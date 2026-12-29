import session from "./_session.js";
import { sessions } from "./_db.js";
export default async function handler(req, res) {
  try {
    if (Number(req.headers["content-length"]) > 2048) {
      res.statusCode = 413;
      return res.end();
    }
    await session(req, res, sessions(req));
  } catch {
    res.statusCode = 503;
    res.end();
  }
}
