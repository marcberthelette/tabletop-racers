// The server's own log (spec 09-03, owner answer #56): one line a call on standard output, which
// Docker keeps, capped in size, and `docker logs` shows. The line holds the time, the address the
// call came from, the player's ID if the route has one, the route and the status; never a token, a
// PIN or a body. Used for statistics and to make the game more secure. Nothing rotates or prunes
// here: Docker's cap (compose.yaml) is the only limit, and a log that cannot be written never stops
// a call.

/** Text from a caller, cut short and with anything unusual replaced. @param {string} text */
const plain = (text) => text.replace(/[^\x21-\x7e]/g, "?").slice(0, 64);

/**
 * @param {(line: string) => void} [write] where a line goes (default: standard output)
 * @param {() => number} [now]
 */
export function createLog(write = console.log, now = Date.now) {
  /** @param {{ id: string | null, address?: string, route: string, status: number }} call */
  return ({ id, address, route, status }) => {
    try {
      write(
        `${new Date(now()).toISOString()} ${address ? plain(address) : "-"} ${id ?? "-"} ${route} ${status}`,
      );
    } catch {
      // The log is never worth a failed call.
    }
  };
}
