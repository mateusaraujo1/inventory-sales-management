export type ActionResult = { ok: true } | { ok: false; error: string };

export function actionError(error: string): ActionResult {
  return { ok: false, error };
}

export const actionOk: ActionResult = { ok: true };
