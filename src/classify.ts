// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Kelvin Gao <mtion@msn.com>

// Ported from flash-deck classify-v2.ts: VLM 截图 + token 元素列表 → 每页 labelZh + 每个 token 的 category。
// 与 flash-deck 版的唯一差异:generateContent 调用被抽象成注入的 VlmProvider;
// base64 转换搬到 provider 内部,本文件只处理 Uint8Array。
import type { VlmProvider, VlmSlideInput, PerSlideClassification } from "./types";

// 枚举单一来源:VLM responseSchema 的 enum 从这两个 const 派生,杜绝漂移。
const SLIDE_TYPE_VALUES = [
  'cover', 'section', 'content', 'stats', 'split',
  'image-split', 'image-hero', 'closing', 'fontRef', 'other',
] as const;

const CATEGORY_VALUES = [
  'title', 'subtitle', 'body', 'image',
  'logo', 'footer', 'pageNumber', 'decoration', 'fixedBrand',
] as const;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          slideIdx: { type: 'integer' },
          slideType: { type: 'string', enum: [...SLIDE_TYPE_VALUES] },
          layoutLabelZh: { type: 'string' },
          layoutDescription: { type: 'string' },
          isTemplate: { type: 'boolean' },
          elements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                token: { type: 'string' },
                category: { type: 'string', enum: [...CATEGORY_VALUES] },
                editable: { type: 'boolean' },
              },
              required: ['token', 'category', 'editable'],
            },
          },
        },
        required: ['slideIdx', 'slideType', 'layoutLabelZh', 'layoutDescription', 'isTemplate', 'elements'],
      },
    },
  },
  required: ['slides'],
};

function buildPrompt(slides: VlmSlideInput[]): string {
  const brief = slides.map((s) => ({
    slideIdx: s.slideIdx,
    elements: s.elements.map((e) => ({ token: e.token, bbox: e.bbox, text: e.text.slice(0, 200), fontSize: e.fontSize })),
  }));
  return `你是 PPTX 模板分析师。下面给你 N 张幻灯片的渲染截图(按 slideIdx 升序),以及每张幻灯片的文字元素列表(token / bbox / 文本 / 字号)。

请为每张幻灯片输出一个对象:
- slideIdx:幻灯片序号
- slideType:"cover"/"section"/"content"/"stats"/"split"/"image-split"/"image-hero"/"closing"/"fontRef"/"other"
- layoutLabelZh:中文版式标签(给用户看),词库:封面/目录/过渡页/章节标题/正文/正文双栏/正文三栏/正文列举/正文图文/左图右文/右图左文/数据统计/结尾页/字体说明/其他
- layoutDescription:50-200 字版式说明(给后续生成 HTML 的 AI 看)
- isTemplate:是否值得当版式(封面/内容是;字体说明页/版权页/空页 不是)
- elements:每个 token 的 { token, category, editable }。token 必须原样来自输入列表,不要新造、不要漏。

category 含义:
- title/subtitle/body:可填入文字(editable=true)
- footer/pageNumber:页脚/页码(editable=false)
- logo/fixedBrand:品牌 logo / 固定品牌文本(editable=false)
- decoration:装饰文字(editable=false)
- image:图片占位元素(罕见,文字 shape 上一般不出现;若出现按装饰处理 editable=false)

输出根对象:{ "slides": [<上述对象> ...] }

文字元素列表(按 slideIdx 升序):
${JSON.stringify(brief, null, 2)}`;
}

// 容错对齐(取代旧 fail-fast):VLM 偶尔漏/多 token 或漏整张是非确定性常态,页数越多越易触发
// (简约 25 页就因"漏 1 个 token"整份失败)。改成自动补齐而非抛错:
//   - VLM 漏掉的 token → 补成 decoration/不可编辑(文字仍渲染,只是不当 AI 可填槽);
//   - VLM 多出的幻觉 token → 丢弃;
//   - VLM 整张漏掉 → 合成默认分类(其他版式,token 全当装饰),保住该页不丢。
// 输出严格按输入 slide 顺序、覆盖每一张,后续 adapter/聚类才不会错位。
function reconcile(inputs: VlmSlideInput[], vlmSlides: PerSlideClassification[]): PerSlideClassification[] {
  const byIdx = new Map(vlmSlides.map((s) => [s.slideIdx, s]));
  let reconciled = 0;
  const out: PerSlideClassification[] = inputs.map((input) => {
    const inputTokens = input.elements.map((e) => e.token);
    const inputSet = new Set(inputTokens);
    const vlm = byIdx.get(input.slideIdx);
    if (!vlm) {
      reconciled++;
      return {
        slideIdx: input.slideIdx, slideType: 'other', layoutLabelZh: '其他',
        layoutDescription: '', isTemplate: true,
        elements: inputTokens.map((token) => ({ token, category: 'decoration' as const, editable: false })),
      };
    }
    const kept = vlm.elements.filter((e) => inputSet.has(e.token));
    const keptSet = new Set(kept.map((e) => e.token));
    const missing = inputTokens.filter((t) => !keptSet.has(t));
    if (kept.length !== vlm.elements.length || missing.length > 0) reconciled++;
    for (const token of missing) kept.push({ token, category: 'decoration', editable: false });
    return { ...vlm, slideIdx: input.slideIdx, elements: kept };
  });
  if (reconciled > 0) {
    console.warn(`[classify] 容错:${reconciled}/${inputs.length} 页 token/slide 与输入不完全一致,已自动补齐(漏→装饰、幻觉→丢弃),不再 fail-fast`);
  }
  return out;
}

export async function classify(
  slides: VlmSlideInput[],
  vlm: VlmProvider,
  model?: string,
): Promise<PerSlideClassification[]> {
  const raw = await vlm({ images: slides.map((s) => s.png), text: buildPrompt(slides) }, { schema: RESPONSE_SCHEMA, model });
  let parsed: { slides?: PerSlideClassification[] };
  try { parsed = JSON.parse(raw); } catch { throw new Error("classify: VLM returned non-JSON"); }
  if (!parsed.slides || !Array.isArray(parsed.slides)) throw new Error("classify: VLM JSON missing slides[]");
  return reconcile(slides, parsed.slides);
}
