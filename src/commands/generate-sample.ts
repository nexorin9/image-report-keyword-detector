/**
 * 示例数据生成器
 * 生成模拟影像报告数据集，用于演示和测试
 */

import { ImagingReport } from '../types';

/**
 * 生成指定数量的示例影像报告
 * 包含正常报告和缺失关键描述词的报告（约30%缺失率）
 */
export function generateSampleData(count: number): ImagingReport[] {
  const reports: ImagingReport[] = [];

  // 胸部CT模板 - 正常（含所有必填关键词）
  const chestCtComplete = [
    '双肺野纹理清晰，双肺门结构正常。纵隔居中，无明显肿大淋巴结。胸腔未见积液。肺叶纹理规则分布。',
    '双肺野透亮度正常，肺叶纹理增粗，双肺门影增大。纵隔无偏移，胸腔未见积液。密度均匀。',
    '双肺野未见明显异常密度影。纵隔居中，纵隔内未见明显肿块。胸腔未见积液。结构清晰。',
    '双肺野清晰，肺叶纹理存在。右肺门结构清楚，左肺门略显模糊。纵隔居中。密度正常。',
  ];

  // 胸部CT模板 - 缺失关键描述词
  const chestCtIncomplete = [
    '双肺野纹理清晰，双肺门结构正常。纵隔居中，无明显肿大淋巴结。', // 缺少：肺叶纹理、密度、结构、胸腔
    '双肺野透亮度正常。纵隔无偏移，胸腔未见积液。', // 缺少：肺叶纹理、肺门、结构、密度
    '双肺野未见明显异常密度影。纵隔居中。胸腔未见积液。', // 缺少：肺叶纹理、肺门、结构
    '双肺野清晰。右肺门结构清楚，左肺门略显模糊。纵隔居中。', // 缺少：肺叶纹理、结构、密度、胸腔
  ];

  // 腹部B超模板 - 正常
  const abdomenComplete = [
    '肝脏大小正常，实质回声均匀，肝内管道走行正常。胆囊形态正常，壁不厚。胰腺大小正常，实质回声均匀。脾脏大小正常。双肾形态正常，皮髓质分界清。腹腔未见明显积液。',
    '肝脏大小正常，实质回声均匀。胆囊壁不厚，腔内未见结石。胰腺形态正常。脾脏不大。双肾皮髓质分界清。腹腔未见积液。实质回声均匀。',
    '肝脏体积正常，实质回声均匀，肝内胆管无扩张。胆囊形态正常，壁薄光滑。胰腺大小正常。脾脏形态正常。肾脏皮髓质分界清。腹腔未见积液。实质回声正常。',
  ];

  // 腹部B超模板 - 缺失关键描述词
  const abdomenIncomplete = [
    '肝脏大小正常，实质回声均匀。胆囊壁不厚。胰腺显示欠清。脾脏不大。腹腔未见积液。', // 缺少：肾脏、腹腔（不完全）、实质回声
    '肝脏体积增大，实质回声偏强。胆囊壁增厚。胰腺显示不清。脾脏增大。', // 缺少：肾脏、腹腔、实质回声
    '肝脏大小正常。胆囊壁不厚，腔内未见结石。胰腺形态正常。脾脏不大。腹腔可见少量积液。', // 缺少：肾脏、实质回声
  ];

  // 头颅MRI模板 - 正常
  const brainMriComplete = [
    '脑实质内未见明显异常信号影。脑室系统形态、位置正常，中线结构居中。T1W、T2W序列未见异常信号。弥散加权未见受限区域。',
    '双侧基底节区可见点状长T1长T2信号，边界模糊。脑室系统轻度扩大，脑沟加深。中线结构居中。T1W、T2W信号异常。弥散加权未见明显受限。',
    '脑实质信号正常，脑室系统形态正常。第三脑室居中，无明显增宽。T1W、T2W信号均匀。弥散加权未见异常。脑实质清晰。',
  ];

  // 头颅MRI模板 - 缺失关键描述词
  const brainMriIncomplete = [
    '脑实质内未见明显异常信号影。脑室系统形态正常，中线结构居中。T1W、T2W未见异常。', // 缺少：弥散受限
    '双侧基底节区可见点状长T1长T2信号。脑室系统扩大。T1W信号异常。弥散加权未见受限。', // 缺少：中线结构、T2W（不完全）、脑实质（不完全）
    '脑实质信号正常。脑室系统形态正常。第三脑室居中。T1W信号均匀。', // 缺少：T2W、弥散受限
  ];

  // 颈椎X光模板 - 正常
  const cervicalSpineComplete = [
    '颈椎椎体形态正常，椎间隙适度。棘突排列整齐。生理曲度存在。椎体边缘可见轻度骨质增生。C3-C4、C4-C5椎间隙正常。',
    '颈椎椎体形态正常，椎间隙变窄。棘突排列整齐。生理曲度变直。椎体边缘可见骨质增生。椎间隙狭窄。C3-C7椎体边缘骨赘形成。',
    '颈椎椎体边缘可见唇样骨质增生。C3-C4、C4-C5椎间隙变窄。棘突序列尚可。生理曲度存在。椎体结构完整。',
  ];

  // 颈椎X光模板 - 缺失关键描述词
  const cervicalSpineIncomplete = [
    '颈椎椎体形态正常。棘突排列整齐。生理曲度存在。椎体边缘可见轻度骨质增生。', // 缺少：椎间隙
    '颈椎椎体边缘可见唇样骨质增生。C3-C4椎间隙变窄。棘突序列尚可。', // 缺少：生理曲度、椎体（不完全）
    '颈椎椎体形态正常，椎间隙变窄。棘突排列整齐。', // 缺少：生理曲度、骨质增生
  ];

  // 腰椎X光模板 - 正常
  const lumbarSpineComplete = [
    '腰椎椎体形态正常，椎间隙适度。棘突排列整齐。生理曲度存在。椎体边缘可见轻度骨质增生。L4-L5椎间隙正常。',
    '腰椎椎体形态正常，椎间隙变窄。棘突排列整齐。生理曲度变直。椎体边缘可见骨质增生，L3-L4、L4-L5椎间隙狭窄。',
    '腰椎椎体边缘可见唇样骨质增生。L2-L3、L3-L4椎间隙变窄。棘突序列尚可。生理曲度存在。椎体结构完整。',
  ];

  // 腰椎X光模板 - 缺失关键描述词
  const lumbarSpineIncomplete = [
    '腰椎椎体形态正常。棘突排列整齐。生理曲度存在。椎体边缘可见轻度骨质增生。', // 缺少：椎间隙
    '腰椎椎体边缘可见唇样骨质增生。L4-L5椎间隙变窄。棘突序列尚可。', // 缺少：生理曲度
    '腰椎椎体形态正常，椎间隙变窄。棘突排列整齐。', // 缺少：生理曲度、骨质增生
  ];

  const templates = [
    { examPart: '胸部CT', examType: 'CT', complete: chestCtComplete, incomplete: chestCtIncomplete },
    { examPart: '腹部B超', examType: 'B超', complete: abdomenComplete, incomplete: abdomenIncomplete },
    { examPart: '头颅MRI', examType: 'MRI', complete: brainMriComplete, incomplete: brainMriIncomplete },
    { examPart: '颈椎X光', examType: 'X光', complete: cervicalSpineComplete, incomplete: cervicalSpineIncomplete },
    { examPart: '腰椎X光', examType: 'X光', complete: lumbarSpineComplete, incomplete: lumbarSpineIncomplete },
  ];

  const doctors = ['张医生', '李医生', '王医生', '刘医生', '陈医生', '赵医生', '孙医生', '周医生'];

  // 生成报告，确保有一定比例的缺失报告（约30%）
  for (let i = 0; i < count; i++) {
    // 选择检查类型（均匀分布）
    const templateIndex = i % templates.length;
    const template = templates[templateIndex];

    // 30%的报告缺失关键描述词
    const isIncomplete = Math.random() < 0.3;

    let reportText: string;
    if (isIncomplete) {
      const textIndex = Math.floor(Math.random() * template.incomplete.length);
      reportText = template.incomplete[textIndex];
    } else {
      const textIndex = Math.floor(Math.random() * template.complete.length);
      reportText = template.complete[textIndex];
    }

    // 生成随机日期（2024年内）
    const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
    const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');

    reports.push({
      reportId: `RPT${String(2024001 + i).padStart(7, '0')}`,
      patientId: `PT${String(10001 + Math.floor(Math.random() * 5000)).padStart(5, '0')}`,
      examType: template.examType,
      examPart: template.examPart,
      reportText: reportText,
      reportDate: `2024-${month}-${day}`,
      reporter: doctors[Math.floor(Math.random() * doctors.length)],
    });
  }

  return reports;
}

/**
 * 将报告数组导出为CSV格式字符串
 */
export function reportsToCSV(reports: ImagingReport[]): string {
  const lines: string[] = ['reportId,patientId,examType,examPart,reportText,reportDate,reporter'];

  for (const report of reports) {
    // CSV字段转义：双引号内如有双引号则替换为两个双引号，整个字段用双引号包裹
    const escapeCsvField = (field: string): string => {
      if (field.includes(',') || field.includes('"') || field.includes('\n')) {
        return `"${field.replace(/"/g, '""')}"`;
      }
      return field;
    };

    const fields = [
      report.reportId,
      report.patientId,
      report.examType,
      report.examPart,
      report.reportText,
      report.reportDate,
      report.reporter || '',
    ].map(escapeCsvField);

    lines.push(fields.join(','));
  }

  return lines.join('\n');
}
