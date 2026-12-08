import { wrap } from "../../_wrap";

// The shared handler reads the raw JSON body itself (readJson), so Vercel's
// automatic body parser must stay off for POST routes.
export const config = { api: { bodyParser: false } };

export default wrap;
