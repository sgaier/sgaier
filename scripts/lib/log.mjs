// Messages in the form that GitHub Actions shows on the page of the run
const line = (message) => String(message).replace(/%/g, '%25').replace(/\r?\n/g, '%0A')

export const warn = (message) => console.log(`::warning::${line(message)}`)
/** Ends the job. Nothing has been written at this point, so the page stays as it is. */
export function stop(message) {
  console.log(`::error::${line(message)}`)
  process.exit(1)
}
