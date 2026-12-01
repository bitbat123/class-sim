# 已废弃：旧的 WebSocket 服务端

联机对战已改为**轮询 + 云函数**，不再需要部署任何服务端。

- 前端：`web/src/components/OnlineRoom.jsx`（房间/准备）
- 前端：`web/src/components/OnlinePlay.jsx`（对局回放）
- 云端：`主页/cloudfunctions/auth/matches.js`

这里的 `index.js` 只是历史遗留，可以删除。`package.json` 里的脚本已改名为 `server:legacy`。