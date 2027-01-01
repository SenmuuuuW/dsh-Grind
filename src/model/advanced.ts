/**
 * 深度学习设计增强：独立的数据模型入口。
 * 拆成两个 <400 行的文件：advanced-schema 带 zod 做校验；advanced-plan 是无 zod 的纯函数，
 * 浏览器端也可以只做 type-only 引用或直接使用它的纯常量/函数。
 */
export * from './advanced-schema.js'
export * from './advanced-plan.js'
export * from './advanced-chapters.js'
export * from './advanced-schedule.js'
export * from './advanced-reading.js'
export * from './advanced-exam.js'
