// Chamado pelo Next quando uma requisição do servidor falha: avisa por e-mail e mantém o log.
export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { alertServerError } = await import("./server/error-alert");
  await alertServerError(err, { path: request.path, method: request.method });
}
