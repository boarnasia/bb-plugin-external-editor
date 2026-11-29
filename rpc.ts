import type { PluginRpcClient } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "./server.ts";

// composer command の run は React の外で動くため、useRpc の代わりに同じ HTTP endpoint を呼ぶ。
export function createRpc(pluginId: string): Pick<PluginRpcClient<typeof rpcContract>, "call"> {
  const call = async (method: string, input: unknown) => {
    const response = await fetch(`/api/v1/plugins/${pluginId}/rpc/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    const body = await response.json();
    if (!body.ok) {
      throw new Error(body.error?.message ?? body.error ?? `HTTP ${response.status}`);
    }
    return body.result;
  };
  return { call } as Pick<PluginRpcClient<typeof rpcContract>, "call">;
}
