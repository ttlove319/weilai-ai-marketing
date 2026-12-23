
## 2026-01-09 新增：手势交互自动退出机制
- **需求描述**：当用户在 30秒 内没有任何手势操作时，自动退出手势交互模式，避免误触和节省资源。
- **修改内容**：
  - **配置增加**：在 `CONFIG` 中新增 `inactivityTimeout: 30000` (30秒)。
  - **状态管理**：
    - 新增 `lastGestureTimeRef` 记录最后一次有效手势的时间戳。
    - 在 `ACTIVE` 状态下，每秒检查一次是否超时。
    - 若超时，自动将状态重置为 `IDLE`。
    - 每次识别到有效手势（非 NONE）或刚进入 `ACTIVE` 态时，重置时间戳。
- **代码变更**：
  - [HandFlowManager.tsx](file:///www/wwwroot/ai.weilai.wang/components/hand-flow/HandFlowManager.tsx)
  - [types.ts](file:///www/wwwroot/ai.weilai.wang/components/hand-flow/types.ts)
