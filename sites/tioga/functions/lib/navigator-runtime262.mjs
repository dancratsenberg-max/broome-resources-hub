// Isolated integration seam. The public API remains disabled in Phase 262.
import {validateNavigatorPayload} from './navigator-request242.mjs';
import {selectTrustedResources} from './navigator-prototype.mjs';
import {makeBudgetReservation} from './navigator-budget249.mjs';
export async function runNavigatorPrototype(options) {
 try {
  const {payload: input,assets,requestUrl,budgetBinding,run}=options;
  let payload=input;
  payload=validateNavigatorPayload(payload);
  if(!payload || typeof run!=='function')return null;
  return await selectTrustedResources({query:payload.query,scope:payload.scope,ids:payload.ids,assets,requestUrl,run,reserve:makeBudgetReservation(budgetBinding)});
 } catch { return null; }
}
