const { runTask } = require('../app/lib/crawler')

async function main() {
  const id = Number(process.argv[2] || 3)
  const res = await runTask(id)
  console.log(JSON.stringify(res, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

