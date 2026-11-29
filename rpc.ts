import type { PluginRpcClient } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server.ts";

// composer command の run は React の外で動くため、useRpc の代わりに同じ HTTP endpoint を呼ぶ。
export function createRpc(pluginId: string): Pick<PluginRpcClient<typeof rpcContract>, "call"> {
  const call = async (method: string, input: unknown) => {
    const body = JSON.stringify(input);
    const response = await fetch(`/api/v1/plugins/${pluginId}/rpc/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      // bb の画面を閉じる途中でも cancel が届くようにする。keepalive は合計 64 KiB までなので小さい要求に限る。
      keepalive: body.length < 32_768,
    });
    const result = await response.json();
    if (!result.ok) {
      throw new Error(result.error?.message ?? result.error ?? `HTTP ${response.status}`);
    }
    return result.result;
  };
  return { call } as Pick<PluginRpcClient<typeof rpcContract>, "call">;
}
