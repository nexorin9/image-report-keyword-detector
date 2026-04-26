/**
 * 规则管理器
 * 支持从 JSON 文件加载规则、自定义规则、添加/删除/修改规则
 * 支持规则版本管理（快照、回滚）
 */

import * as fs from 'fs';
import * as path from 'path';
import { ExamPartRule } from '../types';
import { getBuiltInRules } from './built-in-rules';

/**
 * 规则版本快照
 */
export interface RulesVersionSnapshot {
  version: number;
  timestamp: string;
  description: string;
  rules: ExamPartRule[];
  changeType: 'add' | 'update' | 'remove' | 'load' | 'initial';
}

/**
 * 规则历史记录
 */
export interface RulesHistoryEntry {
  version: number;
  timestamp: string;
  description: string;
  changeType: 'add' | 'update' | 'remove' | 'load' | 'initial';
  rulesCount: number;
}

/**
 * 规则管理器类
 */
export class RulesManager {
  private rules: Map<string, ExamPartRule> = new Map();
  private rulesFilePath: string | null = null;
  private version: number = 1;
  private versionsDir: string = path.join(process.cwd(), 'rules', 'versions');

  constructor() {
    // 初始化时加载内置规则
    this.loadBuiltInRules();
    // 确保版本目录存在
    this.ensureVersionsDir();
    // 保存初始版本快照
    this.saveSnapshot('initial', '初始化内置规则');
  }

  /**
   * 加载内置规则
   */
  private loadBuiltInRules(): void {
    const builtInRules = getBuiltInRules();
    builtInRules.forEach(rule => {
      this.rules.set(rule.examPart, rule);
    });
  }

  /**
   * 从文件加载规则
   * @param filePath 规则文件路径
   */
  public loadRulesFromFile(filePath: string): ExamPartRule[] {
    try {
      const absolutePath = path.resolve(filePath);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`规则文件不存在: ${absolutePath}`);
      }

      const fileContent = fs.readFileSync(absolutePath, 'utf-8');
      const parsedRules = JSON.parse(fileContent);

      // 支持单条规则或规则数组
      let rulesToLoad: ExamPartRule[];
      if (Array.isArray(parsedRules)) {
        rulesToLoad = parsedRules;
      } else if (typeof parsedRules === 'object' && parsedRules !== null) {
        // 可能是包装格式，如 { rules: [...] } 或 { data: [...] } 或 { examPart: ... }
        if ((parsedRules as any).rules) {
          rulesToLoad = (parsedRules as any).rules;
        } else if ((parsedRules as any).data) {
          rulesToLoad = (parsedRules as any).data;
        } else {
          rulesToLoad = [parsedRules as ExamPartRule];
        }
      } else {
        throw new Error('规则文件格式无效');
      }

      // 验证并加载每条规则
      const loadedRules: ExamPartRule[] = [];
      for (const rule of rulesToLoad) {
        if (this.validateRule(rule)) {
          this.rules.set(rule.examPart, rule);
          loadedRules.push(rule);
        } else {
          console.warn(`跳过无效规则: ${JSON.stringify(rule)}`);
        }
      }

      this.rulesFilePath = absolutePath;
      this.version++;
      this.saveSnapshot('load', `从文件加载规则: ${filePath}`);
      return loadedRules;
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`规则文件 JSON 格式错误: ${(error as Error).message}`);
      }
      throw error;
    }
  }

  /**
   * 验证规则格式
   */
  private validateRule(rule: unknown): rule is ExamPartRule {
    if (typeof rule !== 'object' || rule === null) {
      return false;
    }
    const r = rule as Record<string, unknown>;
    return (
      typeof r.examPart === 'string' &&
      r.examPart.length > 0 &&
      Array.isArray(r.requiredKeywords) &&
      r.requiredKeywords.length > 0 &&
      typeof r.description === 'string'
    );
  }

  /**
   * 添加规则
   */
  public addRule(rule: ExamPartRule): void {
    if (!this.validateRule(rule)) {
      throw new Error(`无效的规则格式: ${JSON.stringify(rule)}`);
    }

    if (this.rules.has(rule.examPart)) {
      throw new Error(`规则已存在: ${rule.examPart}，请使用 updateRule 更新`);
    }

    // 设置时间戳
    const now = new Date().toISOString();
    rule.createdAt = rule.createdAt || now;
    rule.updatedAt = now;
    rule.version = rule.version || '1.0.0';

    this.rules.set(rule.examPart, rule);
    this.version++;
    this.saveSnapshot('add', `添加规则: ${rule.examPart}`);
  }

  /**
   * 删除规则
   */
  public removeRule(examPart: string): boolean {
    const deleted = this.rules.delete(examPart);
    if (deleted) {
      this.version++;
      this.saveSnapshot('remove', `删除规则: ${examPart}`);
    }
    return deleted;
  }

  /**
   * 更新规则
   */
  public updateRule(examPart: string, rule: ExamPartRule): void {
    if (!this.rules.has(examPart)) {
      throw new Error(`规则不存在: ${examPart}，请使用 addRule 添加`);
    }

    if (!this.validateRule(rule)) {
      throw new Error(`无效的规则格式: ${JSON.stringify(rule)}`);
    }

    // 保留原始创建时间
    const existingRule = this.rules.get(examPart)!;
    rule.createdAt = existingRule.createdAt;
    rule.updatedAt = new Date().toISOString();

    // 如果 examPart 改变，需要处理映射变更
    if (rule.examPart !== examPart) {
      this.rules.delete(examPart);
    }

    this.rules.set(rule.examPart, rule);
    this.version++;
    this.saveSnapshot('update', `更新规则: ${rule.examPart}`);
  }

  /**
   * 列出所有规则
   */
  public listRules(): ExamPartRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * 获取规则（按检查部位）
   */
  public getRule(examPart: string): ExamPartRule | undefined {
    return this.rules.get(examPart);
  }

  /**
   * 导出规则到文件
   */
  public exportRules(filePath: string): void {
    const rules = this.listRules();
    const jsonContent = JSON.stringify(rules, null, 2);
    const absolutePath = path.resolve(filePath);

    // 确保目录存在
    const dir = path.dirname(absolutePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(absolutePath, jsonContent, 'utf-8');
  }

  /**
   * 获取内置规则
   */
  public getBuiltInRules(): ExamPartRule[] {
    return getBuiltInRules();
  }

  /**
   * 获取当前规则库版本
   */
  public getVersion(): number {
    return this.version;
  }

  /**
   * 获取规则数量
   */
  public getRulesCount(): number {
    return this.rules.size;
  }

  /**
   * 检查规则是否存在
   */
  public hasRule(examPart: string): boolean {
    return this.rules.has(examPart);
  }

  /**
   * 清除所有自定义规则（保留内置规则）
   */
  public clearCustomRules(): void {
    const builtInRules = this.getBuiltInRules();
    this.rules.clear();
    this.loadBuiltInRules();
    this.version++;
  }

  /**
   * 清除所有规则
   */
  public clearAllRules(): void {
    this.rules.clear();
    this.version++;
  }

  /**
   * 获取最后一次加载的规则文件路径
   */
  public getLastLoadedFilePath(): string | null {
    return this.rulesFilePath;
  }

  /**
   * 保存规则到文件
   */
  public saveRules(): void {
    if (this.rulesFilePath) {
      this.exportRules(this.rulesFilePath);
    } else {
      throw new Error('未指定规则文件路径，请使用 exportRules 指定路径');
    }
  }

  /**
   * 确保版本目录存在
   */
  private ensureVersionsDir(): void {
    if (!fs.existsSync(this.versionsDir)) {
      fs.mkdirSync(this.versionsDir, { recursive: true });
    }
  }

  /**
   * 保存规则版本快照
   * @param changeType 变更类型
   * @param description 变更描述
   */
  private saveSnapshot(changeType: RulesVersionSnapshot['changeType'], description: string): void {
    const snapshot: RulesVersionSnapshot = {
      version: this.version,
      timestamp: new Date().toISOString(),
      description,
      changeType,
      rules: this.listRules()
    };

    const snapshotPath = path.join(this.versionsDir, `v${this.version}.json`);
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2), 'utf-8');
  }

  /**
   * 获取版本历史记录（不含完整规则数据）
   */
  public getVersionHistory(): RulesHistoryEntry[] {
    this.ensureVersionsDir();

    if (!fs.existsSync(this.versionsDir)) {
      return [];
    }

    const files = fs.readdirSync(this.versionsDir)
      .filter(f => f.startsWith('v') && f.endsWith('.json'))
      .sort((a, b) => {
        const numA = parseInt(a.slice(1, -5), 10);
        const numB = parseInt(b.slice(1, -5), 10);
        return numA - numB;
      });

    const history: RulesHistoryEntry[] = [];

    for (const file of files) {
      try {
        const content = fs.readFileSync(path.join(this.versionsDir, file), 'utf-8');
        const snapshot: RulesVersionSnapshot = JSON.parse(content);
        history.push({
          version: snapshot.version,
          timestamp: snapshot.timestamp,
          description: snapshot.description,
          changeType: snapshot.changeType,
          rulesCount: snapshot.rules.length
        });
      } catch {
        // 跳过无效文件
      }
    }

    return history;
  }

  /**
   * 获取指定版本的完整快照
   */
  public getVersionSnapshot(version: number): RulesVersionSnapshot | null {
    const snapshotPath = path.join(this.versionsDir, `v${version}.json`);

    if (!fs.existsSync(snapshotPath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(snapshotPath, 'utf-8');
      return JSON.parse(content);
    } catch {
      return null;
    }
  }

  /**
   * 回滚到指定版本
   * @param version 要回滚到的版本号
   * @returns 回滚后的规则列表
   */
  public revertToVersion(version: number): ExamPartRule[] {
    const snapshot = this.getVersionSnapshot(version);

    if (!snapshot) {
      throw new Error(`版本 ${version} 不存在`);
    }

    // 清空当前规则
    this.rules.clear();

    // 加载快照中的规则
    for (const rule of snapshot.rules) {
      this.rules.set(rule.examPart, rule);
    }

    // 更新版本号（创建新版本而不是回退）
    this.version++;

    // 保存回滚快照
    this.saveSnapshot('load', `回滚到版本 ${version}`);

    return this.listRules();
  }

  /**
   * 获取当前版本号
   */
  public getCurrentVersion(): number {
    return this.version;
  }

  /**
   * 获取版本快照存储目录
   */
  public getVersionsDir(): string {
    return this.versionsDir;
  }
}

// 导出单例模式获取默认规则管理器
let defaultRulesManager: RulesManager | null = null;

export function getDefaultRulesManager(): RulesManager {
  if (!defaultRulesManager) {
    defaultRulesManager = new RulesManager();
  }
  return defaultRulesManager;
}
