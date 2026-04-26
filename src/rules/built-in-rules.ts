/**
 * 内置检查部位规则库
 * 包含胸部CT、腹部B超、头颅MRI、颈椎/腰椎X光的必填关键描述词规则
 */

import { ExamPartRule } from '../types';

/**
 * 胸部CT规则
 * 必填描述词：肺野、纵隔、胸腔、肺叶纹理、肺门、结构清晰/模糊、密度影
 */
export const chestCTRule: ExamPartRule = {
  examPart: '胸部CT',
  requiredKeywords: [
    '肺野',
    '纵隔',
    '胸腔',
    '肺叶纹理',
    '肺门',
    '结构',
    '密度',
  ],
  optionalKeywords: [
    '胸膜',
    '心影',
    '大血管',
    '淋巴结',
    '气管',
    '支气管',
  ],
  description: '胸部CT必填描述词规则：需包含肺野、纵隔、胸腔、肺叶纹理、肺门、结构、密度等关键描述',
  version: '1.0.0',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * 腹部B超规则
 * 必填描述词：肝脏、胆囊、胰腺、脾脏、肾脏、腹腔、实质回声
 */
export const abdomenB超Rule: ExamPartRule = {
  examPart: '腹部B超',
  requiredKeywords: [
    '肝脏',
    '胆囊',
    '胰腺',
    '脾脏',
    '肾脏',
    '腹腔',
    '实质回声',
  ],
  optionalKeywords: [
    '肝内外胆管',
    '门静脉',
    '脾静脉',
    '腹水',
    '肠气',
    '肠管',
  ],
  description: '腹部B超必填描述词规则：需包含肝脏、胆囊、胰腺、脾脏、肾脏、腹腔、实质回声等关键描述',
  version: '1.0.0',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * 头颅MRI规则
 * 必填描述词：脑实质、脑室系统、中线结构、T1W/T2W信号、弥散受限
 */
export const brainMRIRule: ExamPartRule = {
  examPart: '头颅MRI',
  requiredKeywords: [
    '脑实质',
    '脑室系统',
    '中线结构',
    'T1W',
    'T2W',
    '弥散受限',
  ],
  optionalKeywords: [
    '硬膜下',
    '硬膜外',
    '脑沟',
    '脑裂',
    '小脑',
    '脑干',
    '信号',
  ],
  description: '头颅MRI必填描述词规则：需包含脑实质、脑室系统、中线结构、T1W/T2W信号、弥散受限等关键描述',
  version: '1.0.0',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * 颈椎X光规则
 * 必填描述词：椎体、椎间隙、棘突、生理曲度、骨质增生
 */
export const cervicalSpineXrayRule: ExamPartRule = {
  examPart: '颈椎X光',
  requiredKeywords: [
    '椎体',
    '椎间隙',
    '棘突',
    '生理曲度',
    '骨质增生',
  ],
  optionalKeywords: [
    '椎间盘',
    '韧带',
    '钙化',
    '滑脱',
    '序列',
    '骨质',
  ],
  description: '颈椎X光必填描述词规则：需包含椎体、椎间隙、棘突、生理曲度、骨质增生等关键描述',
  version: '1.0.0',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * 腰椎X光规则
 * 必填描述词：椎体、椎间隙、棘突、生理曲度、骨质增生
 */
export const lumbarSpineXrayRule: ExamPartRule = {
  examPart: '腰椎X光',
  requiredKeywords: [
    '椎体',
    '椎间隙',
    '棘突',
    '生理曲度',
    '骨质增生',
  ],
  optionalKeywords: [
    '椎间盘',
    '韧带',
    '钙化',
    '滑脱',
    '序列',
    '骨质',
    '骶骨',
  ],
  description: '腰椎X光必填描述词规则：需包含椎体、椎间隙、棘突、生理曲度、骨质增生等关键描述',
  version: '1.0.0',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

/**
 * 获取所有内置规则
 */
export function getBuiltInRules(): ExamPartRule[] {
  return [
    chestCTRule,
    abdomenB超Rule,
    brainMRIRule,
    cervicalSpineXrayRule,
    lumbarSpineXrayRule,
  ];
}

/**
 * 将内置规则导出为JSON格式
 */
export function exportBuiltInRulesAsJson(): string {
  return JSON.stringify(getBuiltInRules(), null, 2);
}
