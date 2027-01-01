import { createServer } from 'node:http'
import { network } from '../../examples/github-dashboard/petasos/network.mts'

createServer(async (req, res) => {
  const answer = await network(new Request(`http://localhost:8787${req.url}`))
  console.log(req.url, answer?.status)
  res.writeHead(answer?.status ?? 500, { 'content-type': 'application/json' })
  res.end(answer ? await answer.text() : '{}')
}).listen(8787)
