// What GitHub answers in the Native smoke. Nothing reaches the network: petasos
// fails a request this leaves out, and names it.
export function network(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/repos/a/missing/pulls') return Response.json({}, { status: 404 })
  if (pathname.endsWith('/pulls')) return Response.json([])
  if (pathname.endsWith('/issues'))
    return Response.json([
      {
        number: 2,
        title: 'A claimed issue',
        state: 'open',
        labels: [{ name: 'taken:agent-1' }],
      },
    ])
}
