// 类型化 RPC 客户端：类型直接来自 server/src/actions.ts（只做 type import，不把服务端代码打进客户端包）。
import type { Actions } from "../../server/src/actions.ts";
import { createActionClient } from "@hatch/space-sdk/client";

export const api = createActionClient<typeof Actions>();

export type { ApiResponse } from "@hatch/space-sdk/client";
