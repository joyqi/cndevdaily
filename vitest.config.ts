import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // worker/ 是独立项目，有自己的依赖和测试配置
    exclude: [...configDefaults.exclude, 'worker/**'],
  },
});
