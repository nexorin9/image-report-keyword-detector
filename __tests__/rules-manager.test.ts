/**
 * 规则管理器单元测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { RulesManager, getDefaultRulesManager } from '../src/rules/rules-manager';
import { ExamPartRule } from '../src/types';

describe('RulesManager', () => {
  const testRulesDir = path.join(__dirname, 'fixtures', 'rules');
  const testVersionsDir = path.join(__dirname, 'fixtures', 'versions');
  // 实际的 versions 目录（RulesManager 构造函数会往这里写快照）
  const actualVersionsDir = path.join(process.cwd(), 'rules', 'versions');

  let rulesManager: RulesManager;

  // Helper: valid rule for adding tests
  const createValidRule = (examPart: string): ExamPartRule => ({
    examPart,
    requiredKeywords: ['关键词1', '关键词2'],
    description: `测试规则 - ${examPart}`,
  });

  beforeEach(() => {
    // 清理实际的 versions 目录，避免旧版本干扰测试
    if (fs.existsSync(actualVersionsDir)) {
      fs.rmSync(actualVersionsDir, { recursive: true, force: true });
    }
    // 每个测试使用独立实例，避免状态污染
    rulesManager = new RulesManager();
    // 清空测试 fixtures 目录
    if (fs.existsSync(testVersionsDir)) {
      fs.rmSync(testVersionsDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testVersionsDir, { recursive: true });
    if (fs.existsSync(testRulesDir)) {
      fs.rmSync(testRulesDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testRulesDir, { recursive: true });
  });

  afterEach(() => {
    // 清理测试文件
    if (fs.existsSync(actualVersionsDir)) {
      fs.rmSync(actualVersionsDir, { recursive: true, force: true });
    }
    if (fs.existsSync(testVersionsDir)) {
      fs.rmSync(testVersionsDir, { recursive: true, force: true });
    }
    if (fs.existsSync(testRulesDir)) {
      fs.rmSync(testRulesDir, { recursive: true, force: true });
    }
  });

  describe('构造函数和初始化', () => {
    it('应该初始化时加载内置规则', () => {
      const manager = new RulesManager();
      expect(manager.getRulesCount()).toBeGreaterThan(0);
    });

    it('内置规则应该包含胸部CT', () => {
      expect(rulesManager.hasRule('胸部CT')).toBe(true);
    });

    it('内置规则应该包含腹部B超', () => {
      expect(rulesManager.hasRule('腹部B超')).toBe(true);
    });

    it('内置规则应该包含头颅MRI', () => {
      expect(rulesManager.hasRule('头颅MRI')).toBe(true);
    });

    it('内置规则应该包含颈椎X光和腰椎X光', () => {
      expect(rulesManager.hasRule('颈椎X光')).toBe(true);
      expect(rulesManager.hasRule('腰椎X光')).toBe(true);
    });

    it('初始版本应该是1', () => {
      expect(rulesManager.getVersion()).toBe(1);
    });
  });

  describe('getBuiltInRules', () => {
    it('应该返回5条内置规则', () => {
      const builtInRules = rulesManager.getBuiltInRules();
      expect(builtInRules).toHaveLength(5);
    });

    it('每条内置规则应该有examPart和requiredKeywords', () => {
      const builtInRules = rulesManager.getBuiltInRules();
      builtInRules.forEach(rule => {
        expect(typeof rule.examPart).toBe('string');
        expect(rule.examPart.length).toBeGreaterThan(0);
        expect(Array.isArray(rule.requiredKeywords)).toBe(true);
        expect(rule.requiredKeywords.length).toBeGreaterThan(0);
      });
    });

    it('返回的数组应该是独立的，不影响内部状态', () => {
      const builtInRules1 = rulesManager.getBuiltInRules();
      const builtInRules2 = rulesManager.getBuiltInRules();
      expect(builtInRules1).not.toBe(builtInRules2);
      expect(builtInRules1).toEqual(builtInRules2);
    });
  });

  describe('listRules', () => {
    it('应该返回所有当前规则', () => {
      const rules = rulesManager.listRules();
      expect(rules.length).toBeGreaterThan(0);
    });

    it('应该返回数组副本而不是内部引用', () => {
      const rules1 = rulesManager.listRules();
      const rules2 = rulesManager.listRules();
      expect(rules1).not.toBe(rules2);
    });

    it('列表中的规则修改不应影响内部状态', () => {
      const rules = rulesManager.listRules();
      if (rules.length > 0) {
        rules[0].examPart = '修改后的检查部位';
        const sameRule = rulesManager.getRule(rules[0].examPart);
        expect(sameRule).toBeUndefined();
      }
    });
  });

  describe('getRule', () => {
    it('应该能获取胸部CT规则', () => {
      const rule = rulesManager.getRule('胸部CT');
      expect(rule).toBeDefined();
      expect(rule!.examPart).toBe('胸部CT');
      expect(rule!.requiredKeywords).toContain('肺野');
    });

    it('获取不存在的规则应返回undefined', () => {
      const rule = rulesManager.getRule('不存在的检查部位');
      expect(rule).toBeUndefined();
    });

    it('应该能获取所有内置规则的详细信息', () => {
      const builtInRules = rulesManager.getBuiltInRules();
      builtInRules.forEach(builtIn => {
        const rule = rulesManager.getRule(builtIn.examPart);
        expect(rule).toBeDefined();
        expect(rule!.requiredKeywords).toEqual(builtIn.requiredKeywords);
      });
    });
  });

  describe('hasRule', () => {
    it('胸部CT应该存在', () => {
      expect(rulesManager.hasRule('胸部CT')).toBe(true);
    });

    it('不存在的规则应该返回false', () => {
      expect(rulesManager.hasRule('完全不存在的检查部位')).toBe(false);
    });

    it('空字符串应该返回false', () => {
      expect(rulesManager.hasRule('')).toBe(false);
    });
  });

  describe('addRule', () => {
    it('应该能添加新规则', () => {
      const newRule = createValidRule('新增检查部位');
      const initialCount = rulesManager.getRulesCount();
      rulesManager.addRule(newRule);
      expect(rulesManager.getRulesCount()).toBe(initialCount + 1);
      expect(rulesManager.hasRule('新增检查部位')).toBe(true);
    });

    it('添加规则后版本号应该增加', () => {
      const initialVersion = rulesManager.getVersion();
      rulesManager.addRule(createValidRule('新增检查部位'));
      expect(rulesManager.getVersion()).toBeGreaterThan(initialVersion);
    });

    it('添加规则应该创建版本快照', () => {
      rulesManager.addRule(createValidRule('新增检查部位'));
      const history = rulesManager.getVersionHistory();
      expect(history.length).toBeGreaterThan(1); // 初始版本 + 添加版本
    });

    it('添加已存在的规则应该抛出错误', () => {
      const rule = createValidRule('胸部CT');
      expect(() => rulesManager.addRule(rule)).toThrow();
    });

    it('添加无效规则应该抛出错误', () => {
      expect(() => rulesManager.addRule({
        examPart: '',
        requiredKeywords: [],
        description: '无效规则'
      } as ExamPartRule)).toThrow();
    });

    it('添加规则应该设置createdAt和updatedAt', () => {
      const newRule = createValidRule('带时间戳的规则');
      rulesManager.addRule(newRule);
      const retrieved = rulesManager.getRule('带时间戳的规则');
      expect(retrieved!.createdAt).toBeDefined();
      expect(retrieved!.updatedAt).toBeDefined();
    });

    it('添加规则应该保存examPart作为key', () => {
      const newRule = createValidRule('关键字检查部位');
      rulesManager.addRule(newRule);
      expect(rulesManager.getRule('关键字检查部位')).toBeDefined();
    });
  });

  describe('removeRule', () => {
    it('应该能删除已存在的规则', () => {
      // 先添加一个规则再删除
      rulesManager.addRule(createValidRule('待删除规则'));
      const countBefore = rulesManager.getRulesCount();
      const result = rulesManager.removeRule('待删除规则');
      expect(result).toBe(true);
      expect(rulesManager.getRulesCount()).toBe(countBefore - 1);
      expect(rulesManager.hasRule('待删除规则')).toBe(false);
    });

    it('删除不存在的规则应该返回false', () => {
      const result = rulesManager.removeRule('完全不存在的规则');
      expect(result).toBe(false);
    });

    it('删除规则应该增加版本号', () => {
      rulesManager.addRule(createValidRule('待删除规则2'));
      const versionBefore = rulesManager.getVersion();
      rulesManager.removeRule('待删除规则2');
      expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
    });

    it('删除规则应该创建版本快照', () => {
      rulesManager.addRule(createValidRule('待删除规则3'));
      const historyCountBefore = rulesManager.getVersionHistory().length;
      rulesManager.removeRule('待删除规则3');
      expect(rulesManager.getVersionHistory().length).toBeGreaterThan(historyCountBefore);
    });

    it('删除内置规则应该成功（允许删除内置规则）', () => {
      // 内置规则在构造函数中加载，removeRule应该也能删除
      const result = rulesManager.removeRule('胸部CT');
      expect(result).toBe(true);
      expect(rulesManager.hasRule('胸部CT')).toBe(false);
    });
  });

  describe('updateRule', () => {
    it('应该能更新已存在的规则', () => {
      const originalRule = rulesManager.getRule('胸部CT');
      const updatedRule: ExamPartRule = {
        ...originalRule!,
        requiredKeywords: ['肺野', '纵隔', '胸腔', '肺叶纹理', '肺门', '结构', '密度', '新增关键词'],
        description: '更新后的胸部CT规则',
      };
      rulesManager.updateRule('胸部CT', updatedRule);
      const retrieved = rulesManager.getRule('胸部CT');
      expect(retrieved!.requiredKeywords).toContain('新增关键词');
      expect(retrieved!.description).toBe('更新后的胸部CT规则');
    });

    it('更新规则应该保留createdAt', () => {
      const originalRule = rulesManager.getRule('胸部CT');
      const createdAt = originalRule!.createdAt;
      const updatedRule: ExamPartRule = {
        ...originalRule!,
        requiredKeywords: ['肺野'],
      };
      rulesManager.updateRule('胸部CT', updatedRule);
      const retrieved = rulesManager.getRule('胸部CT');
      expect(retrieved!.createdAt).toBe(createdAt);
    });

    it('更新规则应该更新updatedAt', () => {
      const originalRule = rulesManager.getRule('胸部CT');
      rulesManager.updateRule('胸部CT', {
        ...originalRule!,
        requiredKeywords: ['肺野'],
      });
      const retrieved = rulesManager.getRule('胸部CT');
      expect(retrieved!.updatedAt).toBeDefined();
    });

    it('更新不存在的规则应该抛出错误', () => {
      expect(() => rulesManager.updateRule('完全不存在的规则', createValidRule('xxx'))).toThrow();
    });

    it('更新无效规则应该抛出错误', () => {
      const rule = rulesManager.getRule('胸部CT')!;
      expect(() => rulesManager.updateRule('胸部CT', {
        ...rule,
        examPart: '', // 置空会使验证失败
      })).toThrow();
    });

    it('更新规则应该增加版本号', () => {
      const originalRule = rulesManager.getRule('胸部CT');
      const versionBefore = rulesManager.getVersion();
      rulesManager.updateRule('胸部CT', {
        ...originalRule!,
        requiredKeywords: ['肺野'],
      });
      expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
    });

    it('更新规则应该创建版本快照', () => {
      const originalRule = rulesManager.getRule('胸部CT');
      const historyCountBefore = rulesManager.getVersionHistory().length;
      rulesManager.updateRule('胸部CT', {
        ...originalRule!,
        requiredKeywords: ['肺野'],
      });
      expect(rulesManager.getVersionHistory().length).toBeGreaterThan(historyCountBefore);
    });
  });

  describe('loadRulesFromFile', () => {
    const createTempRuleFile = (filename: string, content: string | object): string => {
      if (!fs.existsSync(testRulesDir)) {
        fs.mkdirSync(testRulesDir, { recursive: true });
      }
      const filePath = path.join(testRulesDir, filename);
      const fileContent = typeof content === 'string' ? content : JSON.stringify(content);
      fs.writeFileSync(filePath, fileContent, 'utf-8');
      return filePath;
    };

    afterEach(() => {
      // 清理测试文件
      if (fs.existsSync(testRulesDir)) {
        fs.rmSync(testRulesDir, { recursive: true, force: true });
      }
    });

    it('应该能从JSON数组文件加载规则', () => {
      const rule: ExamPartRule = createValidRule('文件加载规则');
      const filePath = createTempRuleFile('rules-array.json', [rule]);
      const loaded = rulesManager.loadRulesFromFile(filePath);
      expect(loaded).toHaveLength(1);
      expect(rulesManager.hasRule('文件加载规则')).toBe(true);
    });

    it('应该能从包装格式{rules:[]}加载规则', () => {
      const rule = createValidRule('包装格式规则');
      const filePath = createTempRuleFile('rules-wrapped.json', { rules: [rule] });
      const loaded = rulesManager.loadRulesFromFile(filePath);
      expect(loaded).toHaveLength(1);
      expect(rulesManager.hasRule('包装格式规则')).toBe(true);
    });

    it('应该能从包装格式{data:[]}加载规则', () => {
      const rule = createValidRule('data格式规则');
      const filePath = createTempRuleFile('rules-data.json', { data: [rule] });
      const loaded = rulesManager.loadRulesFromFile(filePath);
      expect(loaded).toHaveLength(1);
      expect(rulesManager.hasRule('data格式规则')).toBe(true);
    });

    it('应该能从单条规则对象加载', () => {
      const rule = createValidRule('单条规则');
      const filePath = createTempRuleFile('single-rule.json', rule);
      const loaded = rulesManager.loadRulesFromFile(filePath);
      expect(loaded).toHaveLength(1);
      expect(rulesManager.hasRule('单条规则')).toBe(true);
    });

    it('应该跳过无效规则并继续加载', () => {
      const validRule = createValidRule('有效规则');
      const invalidRule = { examPart: '', requiredKeywords: [], description: '无效' };
      const filePath = createTempRuleFile('mixed-rules.json', [validRule, invalidRule as ExamPartRule]);
      const loaded = rulesManager.loadRulesFromFile(filePath);
      expect(loaded).toHaveLength(1);
      expect(loaded[0].examPart).toBe('有效规则');
    });

    it('文件不存在应该抛出错误', () => {
      expect(() => rulesManager.loadRulesFromFile('/path/to/non/existent/file.json')).toThrow();
    });

    it('无效JSON应该抛出语法错误', () => {
      const filePath = createTempRuleFile('invalid.json', '{ broken json }');
      expect(() => rulesManager.loadRulesFromFile(filePath)).toThrow();
    });

    it('加载规则应该增加版本号', () => {
      const rule = createValidRule('版本测试规则');
      const filePath = createTempRuleFile('version-test.json', [rule]);
      const versionBefore = rulesManager.getVersion();
      rulesManager.loadRulesFromFile(filePath);
      expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
    });

    it('加载规则应该创建版本快照', () => {
      const rule = createValidRule('快照测试规则');
      const filePath = createTempRuleFile('snapshot-test.json', [rule]);
      const historyCountBefore = rulesManager.getVersionHistory().length;
      rulesManager.loadRulesFromFile(filePath);
      expect(rulesManager.getVersionHistory().length).toBeGreaterThan(historyCountBefore);
    });

    it('加载规则应该更新最后加载的文件路径', () => {
      const rule = createValidRule('路径测试规则');
      const filePath = createTempRuleFile('path-test.json', [rule]);
      rulesManager.loadRulesFromFile(filePath);
      expect(rulesManager.getLastLoadedFilePath()).toBe(path.resolve(filePath));
    });
  });

  describe('exportRules', () => {
    const exportPath = path.join(__dirname, 'fixtures', 'export-test.json');

    afterEach(() => {
      if (fs.existsSync(exportPath)) {
        fs.unlinkSync(exportPath);
      }
    });

    it('应该能导出所有规则到文件', () => {
      rulesManager.exportRules(exportPath);
      expect(fs.existsSync(exportPath)).toBe(true);
      const content = fs.readFileSync(exportPath, 'utf-8');
      const exported = JSON.parse(content);
      expect(Array.isArray(exported)).toBe(true);
      expect(exported.length).toBeGreaterThan(0);
    });

    it('导出的文件应该包含有效的JSON', () => {
      rulesManager.exportRules(exportPath);
      const content = fs.readFileSync(exportPath, 'utf-8');
      expect(() => JSON.parse(content)).not.toThrow();
    });

    it('导出的规则应该能被重新加载', () => {
      rulesManager.exportRules(exportPath);
      const newManager = new RulesManager();
      newManager.loadRulesFromFile(exportPath);
      // 新加载的规则数量应该等于原始规则数量
      expect(newManager.getRulesCount()).toBeGreaterThanOrEqual(rulesManager.getRulesCount());
    });

    it('导出的文件目录不存在时应该自动创建', () => {
      const nestedPath = path.join(__dirname, 'fixtures', 'nested', 'dir', 'export.json');
      rulesManager.exportRules(nestedPath);
      expect(fs.existsSync(nestedPath)).toBe(true);
      fs.rmSync(path.join(__dirname, 'fixtures', 'nested'), { recursive: true, force: true });
    });
  });

  describe('版本管理', () => {
    describe('getVersion', () => {
      it('初始版本应该是1', () => {
        expect(rulesManager.getVersion()).toBe(1);
      });

      it('添加规则后版本应该增加', () => {
        rulesManager.addRule(createValidRule('版本测试规则'));
        expect(rulesManager.getVersion()).toBeGreaterThan(1);
      });

      it('删除规则后版本应该增加', () => {
        rulesManager.addRule(createValidRule('待删除版本规则'));
        const versionAfterAdd = rulesManager.getVersion();
        rulesManager.removeRule('待删除版本规则');
        expect(rulesManager.getVersion()).toBeGreaterThan(versionAfterAdd);
      });

      it('更新规则后版本应该增加', () => {
        const rule = rulesManager.getRule('胸部CT')!;
        rulesManager.updateRule('胸部CT', { ...rule, requiredKeywords: ['肺野'] });
        expect(rulesManager.getVersion()).toBeGreaterThan(1);
      });
    });

    describe('getVersionHistory', () => {
      it('应该返回版本历史记录', () => {
        const history = rulesManager.getVersionHistory();
        expect(Array.isArray(history)).toBe(true);
        expect(history.length).toBeGreaterThan(0);
      });

      it('历史记录应该按版本号排序', () => {
        rulesManager.addRule(createValidRule('历史测试规则'));
        const history = rulesManager.getVersionHistory();
        for (let i = 1; i < history.length; i++) {
          expect(history[i].version).toBeGreaterThan(history[i - 1].version);
        }
      });

      it('每条历史记录应该包含必要字段', () => {
        const history = rulesManager.getVersionHistory();
        history.forEach(entry => {
          expect(typeof entry.version).toBe('number');
          expect(typeof entry.timestamp).toBe('string');
          expect(typeof entry.description).toBe('string');
          expect(typeof entry.changeType).toBe('string');
          expect(typeof entry.rulesCount).toBe('number');
        });
      });

      it('初始版本changeType应该是initial', () => {
        const history = rulesManager.getVersionHistory();
        expect(history[0].changeType).toBe('initial');
      });
    });

    describe('getVersionSnapshot', () => {
      it('应该能获取指定版本的完整快照', () => {
        rulesManager.addRule(createValidRule('快照测试规则'));
        const history = rulesManager.getVersionHistory();
        const latestVersion = history[history.length - 1].version;
        const snapshot = rulesManager.getVersionSnapshot(latestVersion);
        expect(snapshot).toBeDefined();
        expect(snapshot!.version).toBe(latestVersion);
        expect(Array.isArray(snapshot!.rules)).toBe(true);
      });

      it('获取不存在的版本应该返回null', () => {
        const snapshot = rulesManager.getVersionSnapshot(99999);
        expect(snapshot).toBeNull();
      });
    });

    describe('revertToVersion', () => {
      it('应该能回滚到指定版本', () => {
        rulesManager.addRule(createValidRule('回滚测试规则'));
        const history = rulesManager.getVersionHistory();
        // 回滚到初始版本（version 1）
        const rules = rulesManager.revertToVersion(1);
        expect(Array.isArray(rules)).toBe(true);
      });

      it('回滚后规则应该恢复到指定版本的状态', () => {
        // 添加一条新规则
        rulesManager.addRule(createValidRule('回滚状态测试'));
        const beforeRevert = rulesManager.listRules().length;
        // 回滚到版本1
        rulesManager.revertToVersion(1);
        const afterRevert = rulesManager.listRules().length;
        expect(afterRevert).toBeLessThan(beforeRevert);
      });

      it('回滚到不存在的版本应该抛出错误', () => {
        expect(() => rulesManager.revertToVersion(99999)).toThrow();
      });

      it('回滚应该创建新版本而不是真正回退版本号', () => {
        rulesManager.addRule(createValidRule('回滚版本号测试'));
        const versionBefore = rulesManager.getVersion();
        rulesManager.revertToVersion(1);
        expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
      });
    });

    describe('getVersionsDir', () => {
      it('应该返回版本快照存储目录路径', () => {
        const versionsDir = rulesManager.getVersionsDir();
        expect(typeof versionsDir).toBe('string');
        expect(versionsDir.length).toBeGreaterThan(0);
      });

      it('版本目录应该存在', () => {
        const versionsDir = rulesManager.getVersionsDir();
        expect(fs.existsSync(versionsDir)).toBe(true);
      });
    });
  });

  describe('clearCustomRules', () => {
    it('应该清除所有自定义规则但保留内置规则', () => {
      // 先添加自定义规则
      rulesManager.addRule(createValidRule('自定义规则'));
      const countBefore = rulesManager.getRulesCount();
      rulesManager.clearCustomRules();
      // 应该回到内置规则数量
      expect(rulesManager.getRulesCount()).toBeLessThan(countBefore);
    });

    it('清除后内置规则仍然存在', () => {
      rulesManager.clearCustomRules();
      expect(rulesManager.hasRule('胸部CT')).toBe(true);
      expect(rulesManager.hasRule('腹部B超')).toBe(true);
    });

    it('清除后版本号应该增加', () => {
      const versionBefore = rulesManager.getVersion();
      rulesManager.clearCustomRules();
      expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
    });
  });

  describe('clearAllRules', () => {
    it('应该清除所有规则', () => {
      rulesManager.clearAllRules();
      expect(rulesManager.getRulesCount()).toBe(0);
    });

    it('清除后所有规则查询应该返回undefined或false', () => {
      rulesManager.clearAllRules();
      expect(rulesManager.hasRule('胸部CT')).toBe(false);
      expect(rulesManager.getRule('胸部CT')).toBeUndefined();
    });

    it('清除后版本号应该增加', () => {
      const versionBefore = rulesManager.getVersion();
      rulesManager.clearAllRules();
      expect(rulesManager.getVersion()).toBeGreaterThan(versionBefore);
    });
  });

  describe('getLastLoadedFilePath', () => {
    it('初始应该返回null', () => {
      expect(rulesManager.getLastLoadedFilePath()).toBeNull();
    });

    it('加载文件后应该返回文件路径', () => {
      const tempDir = path.join(__dirname, 'fixtures', 'rules');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      const filePath = path.join(tempDir, 'temp-rules.json');
      fs.writeFileSync(filePath, JSON.stringify([createValidRule('临时规则')]), 'utf-8');
      rulesManager.loadRulesFromFile(filePath);
      expect(rulesManager.getLastLoadedFilePath()).toBe(path.resolve(filePath));
      fs.rmSync(tempDir, { recursive: true, force: true });
    });
  });

  describe('getRulesCount', () => {
    it('初始应该返回内置规则数量', () => {
      const count = rulesManager.getRulesCount();
      expect(count).toBe(5); // 5条内置规则
    });

    it('添加规则后数量应该增加', () => {
      rulesManager.addRule(createValidRule('计数测试规则'));
      expect(rulesManager.getRulesCount()).toBe(6);
    });

    it('删除规则后数量应该减少', () => {
      rulesManager.addRule(createValidRule('删除计数规则'));
      const countBefore = rulesManager.getRulesCount();
      rulesManager.removeRule('删除计数规则');
      expect(rulesManager.getRulesCount()).toBe(countBefore - 1);
    });
  });

  describe('getCurrentVersion', () => {
    it('应该返回当前版本号', () => {
      expect(rulesManager.getCurrentVersion()).toBe(rulesManager.getVersion());
    });
  });

  describe('saveRules', () => {
    it('未设置文件路径时应该抛出错误', () => {
      const newManager = new RulesManager();
      expect(() => newManager.saveRules()).toThrow();
    });
  });

  describe('单例模式', () => {
    it('getDefaultRulesManager应该返回单例', () => {
      const instance1 = getDefaultRulesManager();
      const instance2 = getDefaultRulesManager();
      expect(instance1).toBe(instance2);
    });

    it('单例应该在首次调用时创建', () => {
      // 注意：这个测试可能受其他测试影响，因为单例是全局的
      const instance = getDefaultRulesManager();
      expect(instance).toBeDefined();
      expect(typeof instance.listRules).toBe('function');
    });
  });

  describe('边界情况和错误处理', () => {
    it('处理空examPart的规则应该失败', () => {
      expect(() => rulesManager.addRule({
        examPart: '',
        requiredKeywords: ['关键词'],
        description: '空检查部位'
      } as ExamPartRule)).toThrow();
    });

    it('处理空requiredKeywords的规则应该失败', () => {
      expect(() => rulesManager.addRule({
        examPart: '测试部位',
        requiredKeywords: [],
        description: '空关键词'
      } as ExamPartRule)).toThrow();
    });

    it('处理null输入应该返回false或undefined', () => {
      expect(rulesManager.hasRule(null as any)).toBe(false);
      expect(rulesManager.getRule(null as any)).toBeUndefined();
    });

    it('处理undefined输入应该返回false或undefined', () => {
      expect(rulesManager.hasRule(undefined as any)).toBe(false);
      expect(rulesManager.getRule(undefined as any)).toBeUndefined();
    });
  });
});