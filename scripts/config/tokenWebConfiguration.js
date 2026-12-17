import { MODULE_ID } from "../module/moduleConstants.js";

const PRESERVE_WEBS_FLAG = "preserveWebs";

export const PRESERVE_WEBS_FIELD = `flags.${MODULE_ID}.${PRESERVE_WEBS_FLAG}`;

/** A placed token has its own copy of any flags inherited at creation. */
export function preservesWebsOnCrossing(token) {
  const document = token?.document ?? token;
  return (document?.flags ?? document?._source?.flags)?.[MODULE_ID]?.[PRESERVE_WEBS_FLAG] === true;
}
