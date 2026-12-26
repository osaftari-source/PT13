/**
 * Portfolio Tracker — Apps Script Backend
 * OS v13.7.0 — Safer saves: text stays text, one save at a time, no invalid numbers
 *
 * Setup:
 * 1. Import Portfolio_Tracker_OS_v13_0_0_Google_Sheets_Backend_Migration.xlsx
 *    into a NEW Google Sheet.
 * 2. Add this script to Extensions > Apps Script in the new workbook.
 * 3. In Project Settings > Script properties add PORTFOLIO_SECRET_TOKEN.
 * 4. Deploy as Web App, execute as yourself, grant access only as needed.
 */

const APP_VERSION = 'OS v13.7.0';
const TOKEN_PROPERTY = 'PORTFOLIO_SECRET_TOKEN';
const TABLES = {
  accounts: 'Config_Accounts',
  instruments: 'Config_Instruments',
  categories: 'Config_Categories',
  settings: 'Settings',
  plans: 'Monthly_Plan',
  transactions: 'Workbook',
  balances: 'AccountBalances',
  valuations: 'Asset_Valuations',
  receivables: 'Receivables',
  snapshots: 'Portfolio_Snapshots',
  cardBase: 'Card_Base',
  cardBills: 'Card_Bills'
};

// Columns that hold a month (YYYY-MM). Kept as text so Google Sheets doesn't turn them into dates.
const MONTH_COLUMNS = ['reporting_month','start_month','end_month'];
const CARD_BASE_KINDS = ['instalment','subscription','fee','yearly'];

const HEADERS = {
  Workbook: ['transaction_id','created_timestamp','transaction_date','reporting_month','transaction_type','category_id','amount','account_id','from_account_id','to_account_id','instrument_id','receivable_id','note','source','my_share','reimbursable_amount','reimbursement_status','reimbursement_date','reimbursement_account_id','reimbursement_amount','legacy_type','legacy_instrument','migration_notes','last_updated_timestamp','cost_centre','behaviour','from_instrument_id','to_instrument_id','amount_status','base_item_id','card_posting_date'],
  AccountBalances: ['reporting_month','account_id','actual_balance','balance_observed_date','source','status','notes'],
  Asset_Valuations: ['valuation_id','reporting_month','instrument_id','value_type','amount','source','status','value_observed_date','statement_received_date','replaces_valuation_id','notes'],
  Receivables: ['receivable_id','short_reference','origination_date','original_amount','source_account_id','due_date','status','notes','created_source'],
  Portfolio_Snapshots: ['snapshot_id','reporting_month','instrument_id','amount','value_basis','status','source_reference','notes'],
  Card_Base: ['base_item_id','account_id','kind','display_name','amount','usual_day','start_month','end_month','category_id','amount_status','active','notes'],
  Card_Bills: ['bill_id','account_id','bill_date','due_date','total_amount','minimum_due','kind','last_updated_timestamp','notes']
};

function doGet(e) {
  try {
    const body = parseRequestBody(e);
    const action = String(body.action || '').trim();
    if (action) {
      requireAuth(body.token);
      if (action === 'getAll') return respond(loadAll());
      throw new Error('Unsupported GET action.');
    }
  } catch (err) {
    return respond({ ok: false, error: String(err && err.message ? err.message : err) });
  }
  return respond({ ok: true, app: 'PortOS API', version: APP_VERSION, privateData: false });
}

function doPost(e) {
  try {
    const body = parseRequestBody(e);
    requireAuth(body.token);
    const action = String(body.action || '').trim();
    if (action === 'getAll') return respond(loadAll());
    if (action === 'addTransaction') return respond({ ok: true, lastSync: nowIso(), transaction: addTransaction(body.transaction || {}) });
    if (action === 'updateTransaction') return respond({ ok: true, lastSync: nowIso(), transaction: withLock(function() { return updateTransaction(body.transaction_id, body.transaction || {}); }) });
    if (action === 'deleteTransaction') return respond({ ok: true, lastSync: nowIso(), deleted: withLock(function() { return deleteTransaction(body.transaction_id); }) });
    if (action === 'recordReimbursement') return respond({ ok: true, lastSync: nowIso(), transaction: withLock(function() { return recordReimbursement(body.transaction_id, body.reimbursement || {}); }) });
    if (action === 'createReceivable') return respond({ ok: true, lastSync: nowIso(), result: createReceivable(body.receivable || {}) });
    if (action === 'recordReceivableSettlement') return respond({ ok: true, lastSync: nowIso(), transaction: withLock(function() { return recordReceivableSettlement(body.settlement || {}); }) });
    if (action === 'updateReceivableMetadata') return respond({ ok: true, lastSync: nowIso(), receivable: withLock(function() { return updateReceivableMetadata(body.receivable_id, body.updates || {}); }) });
    if (action === 'saveAccountBalance') return respond({ ok: true, lastSync: nowIso(), balance: withLock(function() { return saveAccountBalance(body.balance || {}); }) });
    if (action === 'saveValuation') return respond({ ok: true, lastSync: nowIso(), valuation: withLock(function() { return saveValuation(body.valuation || {}); }) });
    if (action === 'confirmValuation') return respond({ ok: true, lastSync: nowIso(), valuation: withLock(function() { return confirmValuation(body.valuation || {}); }) });
    if (action === 'saveMonthSnapshot') return respond({ ok: true, lastSync: nowIso(), rows: withLock(function() { return saveMonthSnapshot(body.reporting_month, body.status, body.rows || []); }) });
    if (action === 'saveCardBill') return respond({ ok: true, lastSync: nowIso(), result: saveCardBill(body.bill || {}) });
    if (action === 'saveCardBase') return respond({ ok: true, lastSync: nowIso(), item: saveCardBase(body.item || {}) });
    if (action === 'deactivateCardBase') return respond({ ok: true, lastSync: nowIso(), item: deactivateCardBase(body.base_item_id) });
    if (action === 'saveCardLimit') return respond({ ok: true, lastSync: nowIso(), limit: saveCardLimit(body.amount) });
    throw new Error('Unsupported action.');
  } catch (err) {
    return respond({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function loadAll() {
  ensureRequiredSheets();
  return {
    ok: true,
    privateData: true,
    version: APP_VERSION,
    lastSync: nowIso(),
    config: {
      accounts: readRows(TABLES.accounts).map(clientAccountConfig),
      instruments: readRows(TABLES.instruments).map(clientInstrumentConfig),
      categories: readRows(TABLES.categories)
    },
    settings: clientSettings(readRows(TABLES.settings)),
    monthlyPlan: readRows(TABLES.plans),
    transactions: readRows(TABLES.transactions),
    accountBalances: readRows(TABLES.balances),
    assetValuations: readRows(TABLES.valuations),
    receivables: readRows(TABLES.receivables),
    portfolioSnapshots: readRows(TABLES.snapshots),
    cardBase: readRows(TABLES.cardBase),
    cardBills: readRows(TABLES.cardBills)
  };
}


function parseRequestBody(e) {
  const raw = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '';
  const params = (e && e.parameter) ? e.parameter : {};
  if (params.payload) {
    try { return JSON.parse(String(params.payload)); }
    catch (err) { throw new Error('Invalid JSON payload: ' + (err && err.message ? err.message : err)); }
  }
  if (raw) {
    try { return JSON.parse(raw); }
    catch (jsonErr) {
      if (raw.indexOf('payload=') === 0) {
        try {
          const decoded = decodeURIComponent(raw.replace(/^payload=/, '').replace(/\+/g, ' '));
          return JSON.parse(decoded);
        } catch (payloadErr) {
          throw new Error('Invalid JSON payload: ' + (payloadErr && payloadErr.message ? payloadErr.message : payloadErr));
        }
      }
      throw new Error('Invalid JSON request body: ' + (jsonErr && jsonErr.message ? jsonErr.message : jsonErr));
    }
  }
  return {};
}

function requireAuth(token) {
  const expected = PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY);
  if (!expected) throw new Error('Backend secret token has not been configured.');
  if (!token || String(token) !== String(expected)) throw new Error('Authorisation failed.');
}
function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }
function nowIso() { return new Date().toISOString(); }
function respond(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function key(v) { return String(v === null || v === undefined ? '' : v).trim().toLowerCase(); }
function text(v) { return String(v === null || v === undefined ? '' : v).trim(); }
function number(v) { const n = Number(String(v === null || v === undefined ? '' : v).replace(/,/g,'')); return isFinite(n) ? n : 0; }
function isoDate(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const d = new Date(v); return isNaN(d) ? text(v) : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
function reportingMonthFromDate(v) { const d = isoDate(v); return d ? d.slice(0,7) : ''; }
function monthKey(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM');
  const s = text(v);
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0,7);
  const d = new Date(s);
  return isNaN(d) ? s : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM');
}
function withLock(work) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  // Google Sheets can hold writes back, so they are sent before the next save may start.
  try { return work(); } finally { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
}
function has(obj, field) { return !!obj && obj[field] !== undefined && obj[field] !== null; }
function strictNumber(v, message) {
  const raw = text(v).replace(/,/g,''); const n = Number(raw);
  if (raw === '' || !isFinite(n)) throw new Error(message);
  return n;
}
function strictDate(v, message) {
  const raw = text(v), d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : isoDate(v); const parts = d.split('-').map(Number);
  const check = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || check.getUTCMonth() !== parts[1] - 1 || check.getUTCDate() !== parts[2]) throw new Error(message);
  return d;
}
function newId(prefix) { return prefix + '_' + Utilities.getUuid().replace(/-/g,'').slice(0,18); }

function ensureRequiredSheets() {
  Object.keys(HEADERS).forEach(function(name) { ensureSheet(name, HEADERS[name]); });
}
function ensureSheet(name, headers) {
  let sh = ss().getSheetByName(name);
  if (!sh) { sh = ss().insertSheet(name); sh.getRange(1,1,1,headers.length).setValues([headers]); return sh; }
  const lastCol = Math.max(1, sh.getLastColumn());
  const existing = sh.getRange(1,1,1,lastCol).getValues()[0].map(key);
  const comparable = Math.min(existing.length, headers.length);
  for (let i = 0; i < comparable; i++) {
    if (key(existing[i]) !== key(headers[i])) throw new Error('Sheet ' + name + ' headers do not match v13 schema. Repair the sheet before use.');
  }
  if (existing.length < headers.length) {
    const missing = headers.slice(existing.length);
    sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  return sh;
}
function getSheet(name) { const sh = ss().getSheetByName(name); if (!sh) throw new Error('Required sheet not found: ' + name); return sh; }
function readRows(name) {
  const sh = getSheet(name); const values = sh.getDataRange().getValues(); if (!values.length) return [];
  const headers = values[0].map(key); const out = [];
  values.slice(1).forEach(function(row) {
    if (!row.some(function(v){ return text(v) !== ''; })) return;
    const obj = {};
    headers.forEach(function(h, i) {
      let v = row[i];
      if (MONTH_COLUMNS.indexOf(h) >= 0) v = monthKey(v);
      else if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) v = isoDate(v);
      obj[h] = v;
    });
    out.push(obj);
  });
  return out;
}
function clientAccountConfig(row) { const out = Object.assign({}, row); out.include_in_quick_sum = out.include_in_actual_bni_sum; delete out.include_in_actual_bni_sum; return out; }
function clientInstrumentConfig(row) {
  const out = Object.assign({}, row); out.include_in_quick_sum = out.include_in_actual_bni_sum; delete out.include_in_actual_bni_sum;
  // Monthly_Plan in the v13 backend uses canonical instrument IDs.
  // Returning this only after authentication keeps instrument mapping private.
  out.plan_category_id = key(out.instrument_id);
  return out;
}
function rowsToSettings(rows) { const out = {}; rows.forEach(function(r){ out[key(r.key)] = r.value; }); return out; }
function clientSettings(rows) { const out = rowsToSettings(rows); if (!out.quick_sum_label || key(out.quick_sum_label) === 'configured account quick sum') out.quick_sum_label = 'Actual BNI Account Quick Sum'; return out; }
function rowMap(headers, obj) { return headers.map(function(h) { return obj[h] === undefined ? '' : obj[h]; }); }
// Google Sheets reads text that starts with = or + as a formula. The apostrophe tells it to keep the text as it is, and is not
// part of the value. Should it ever be kept, the text shows an extra apostrophe but still does not run.
function plainText(v) { return typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v; }
function writeObjectRow(sh, row, headers, obj) {
  const values = rowMap(headers, obj).map(plainText);
  const monthCols = MONTH_COLUMNS.map(function(h) { return headers.indexOf(h); }).filter(function(i) { return i >= 0; });
  monthCols.forEach(function(i) { values[i] = monthKey(values[i]); });
  const range = sh.getRange(row,1,1,headers.length); range.setValues([values]);
  monthCols.forEach(function(i) { sh.getRange(row,i+1).setNumberFormat('@').setValue(values[i]); });
  return obj;
}
function findRowByValue(sh, col, value) {
  if (sh.getLastRow() < 2) return 0;
  const vals = sh.getRange(2,col,sh.getLastRow()-1,1).getValues();
  for (let i=0; i<vals.length; i++) if (String(vals[i][0]) === String(value)) return i + 2;
  return 0;
}
function appendObject(sheetName, headers, obj) {
  const sh = ensureSheet(sheetName, headers); const row = sh.getLastRow() + 1; writeObjectRow(sh, row, headers, obj); return obj;
}
function updateObjectAt(sh, row, headers, obj) { return writeObjectRow(sh, row, headers, obj); }
function configuredValues(sheetName, idField) { const out = {}; readRows(sheetName).forEach(function(r){ if (r.active === true || key(r.active) === 'true') out[key(r[idField])] = r; }); return out; }
function configuredAllValues(sheetName, idField) { const out = {}; readRows(sheetName).forEach(function(r){ out[key(r[idField])] = r; }); return out; }
function categoryAllowedForTransaction(category, activeCategories, allCategories, existing) {
  if (activeCategories[category]) return true;
  return !!(existing && key(existing.category_id) === category && allCategories[category]);
}

function normalizeTransaction(input, isUpdate, existing) {
  const type = key(input.transaction_type || input.type);
  const allowed = ['income','expense','investment','reallocation','transfer','split_bill','receivable_out','receivable_settlement','card_refund'];
  if (allowed.indexOf(type) < 0) throw new Error('Invalid transaction type.');
  const transactionDate = isoDate(input.transaction_date || input.date);
  if (!transactionDate) throw new Error('Transaction date is required.');
  const amount = number(input.amount); if (!(amount > 0)) throw new Error('Amount must be greater than zero.');
  const accounts = configuredValues(TABLES.accounts,'account_id');
  const instruments = configuredValues(TABLES.instruments,'instrument_id');
  const allInstruments = configuredAllValues(TABLES.instruments,'instrument_id');
  const categories = configuredValues(TABLES.categories,'category_id');
  const allCategories = configuredAllValues(TABLES.categories,'category_id');
  const account = key(input.account_id || input.account), from = key(input.from_account_id || input.from_account), to = key(input.to_account_id || input.to_account);
  const fromInstrument = key(input.from_instrument_id || input.from_instrument), toInstrument = key(input.to_instrument_id || input.to_instrument);
  const category = key(input.category_id || input.category), instrument = key(input.instrument_id || input.instrument), receivable = text(input.receivable_id);
  if (['income','expense','investment','split_bill','receivable_out','receivable_settlement','card_refund'].indexOf(type) >= 0 && !accounts[account]) throw new Error('Select a valid cash account.');
  if (type === 'transfer' && (!accounts[from] || !accounts[to] || from === to)) throw new Error('Select two different valid transfer accounts.');
  if (type === 'reallocation') {
    const sourceCount = (from ? 1 : 0) + (fromInstrument ? 1 : 0), destinationCount = (to ? 1 : 0) + (toInstrument ? 1 : 0);
    if (sourceCount !== 1 || destinationCount !== 1) throw new Error('Select exactly one From Asset and one To Asset.');
    if (from && !accounts[from]) throw new Error('Select a valid source cash account.');
    if (to && !accounts[to]) throw new Error('Select a valid destination cash account.');
    if (fromInstrument && !allInstruments[fromInstrument]) throw new Error('Select a valid source investment instrument.');
    if (toInstrument && !instruments[toInstrument]) {
      const unchangedLegacyDestination = isUpdate && existing && key(existing.to_instrument_id) === toInstrument && allInstruments[toInstrument];
      if (!unchangedLegacyDestination) throw new Error('Select an active destination investment instrument.');
    }
    if (from && to) throw new Error('Use Transfer for cash-account to cash-account movements.');
    if (fromInstrument && toInstrument && fromInstrument === toInstrument) throw new Error('From Asset and To Asset must be different.');
  }
  if ((type === 'income' || type === 'expense' || type === 'split_bill' || type === 'card_refund') && !categoryAllowedForTransaction(category, categories, allCategories, isUpdate ? existing : null)) throw new Error('Select a valid category.');
  if (type === 'investment' && !instruments[instrument]) throw new Error('Select a valid investment instrument.');
  if ((type === 'receivable_out' || type === 'receivable_settlement') && !receivable) throw new Error('Receivable reference is required.');
  const ownShare = number(input.my_share), reimbursable = type === 'split_bill' ? Math.max(0, amount - ownShare) : number(input.reimbursable_amount);
  if (type === 'split_bill' && (!(ownShare > 0) || ownShare > amount)) throw new Error('Split Bill own share must be greater than zero and not exceed total paid.');
  const categoryConfig = allCategories[category] || categories[category] || {};
  const onCard = ['expense','split_bill','card_refund'].indexOf(type) >= 0 && isCard(accounts[account]);
  const reimbursementAccount = type === 'split_bill' ? key(input.reimbursement_account_id || input.reimbursement_account || (onCard ? '' : account)) : '';
  checkCardAccounts({ type: type, account: account, from: from, to: to, reimbursementAccount: reimbursementAccount, reimbursed: key(input.reimbursement_status) === 'reimbursed' }, accounts, configuredAllValues(TABLES.accounts,'account_id'));
  checkCardPaymentCategory(type, category, categoryConfig, onCard, isUpdate ? existing : null);
  const card = cardFields(input, isUpdate ? existing : null, onCard ? account : '');
  if (onCard) checkAfterOpeningBill(account, card.card_posting_date || transactionDate);
  const noteValue = text(input.note);
  if ((type === 'expense' || type === 'split_bill') && category === 'cash_withdrawal' && !noteValue) {
    const unchangedLegacy = isUpdate && existing && key(existing.category_id) === 'cash_withdrawal' && !text(existing.note);
    if (!unchangedLegacy) throw new Error('What was this for? Add a note for cash / e-wallet use.');
  }
  return {
    transaction_id: text(input.transaction_id) || newId('tx'),
    created_timestamp: text(input.created_timestamp) || nowIso(),
    transaction_date: transactionDate,
    reporting_month: reportingMonthFromDate(transactionDate),
    transaction_type: type,
    category_id: category,
    amount: amount,
    account_id: account,
    from_account_id: from,
    to_account_id: to,
    instrument_id: instrument,
    receivable_id: receivable,
    note: noteValue,
    source: text(input.source) || 'app',
    my_share: type === 'split_bill' ? ownShare : 0,
    reimbursable_amount: type === 'split_bill' ? reimbursable : 0,
    reimbursement_status: type === 'split_bill' ? (key(input.reimbursement_status) === 'reimbursed' ? 'reimbursed' : 'pending') : '',
    reimbursement_date: type === 'split_bill' ? isoDate(input.reimbursement_date) : '',
    reimbursement_account_id: reimbursementAccount,
    reimbursement_amount: type === 'split_bill' && key(input.reimbursement_status) === 'reimbursed' ? (number(input.reimbursement_amount) || reimbursable) : 0,
    legacy_type: text(input.legacy_type),
    legacy_instrument: text(input.legacy_instrument),
    migration_notes: text(input.migration_notes),
    last_updated_timestamp: nowIso(),
    cost_centre: text(categoryConfig.cost_centre || input.cost_centre),
    behaviour: text(categoryConfig.behaviour || input.behaviour),
    from_instrument_id: type === 'reallocation' ? fromInstrument : '',
    to_instrument_id: type === 'reallocation' ? toInstrument : '',
    amount_status: card.amount_status,
    base_item_id: card.base_item_id,
    card_posting_date: card.card_posting_date
  };
}

function isCard(account) { return !!account && key(account.account_type) === 'credit_card'; }
// A card can be used for purchases, shared purchases and refunds, and it can receive a transfer (a bill payment). Nothing else.
function checkCardAccounts(tx, accounts, allAccounts) {
  if (tx.type === 'card_refund' && !isCard(accounts[tx.account])) throw new Error('A card refund needs a credit card.');
  if (['expense','split_bill','card_refund'].indexOf(tx.type) < 0 && isCard(accounts[tx.account])) throw new Error('A credit card can only be used for purchases and refunds.');
  if (isCard(accounts[tx.from])) throw new Error('Money cannot be moved out of a credit card.');
  if (tx.type !== 'transfer' && isCard(accounts[tx.to])) throw new Error('Pay a credit card with a transfer.');
  if (isCard(allAccounts[tx.reimbursementAccount])) throw new Error('Choose the bank or cash account that received the money.');
  if (tx.type === 'split_bill' && tx.reimbursed && !tx.reimbursementAccount) throw new Error('Choose the bank or cash account that received the money.');
}
// Category credit_card was how a bill payment was recorded before the card menu. Once it is closed for new entries,
// old rows can still be edited, but no new one can be added.
function checkCardPaymentCategory(type, category, config, onCard, existing) {
  if (category !== 'credit_card' || ['expense','split_bill','card_refund'].indexOf(type) < 0) return;
  if (onCard) throw new Error('Choose what the purchase was for, not Credit Card.');
  const closed = config.allow_transaction_entry === false || key(config.allow_transaction_entry) === 'false';
  if (closed && !(existing && key(existing.category_id) === 'credit_card')) throw new Error('Pay a credit card with a transfer from your bank account to the card.');
}
// A field that is not sent keeps its stored value. A field sent blank is cleared.
function cardFields(input, existing, cardAccount) {
  if (!cardAccount) return { amount_status: '', base_item_id: '', card_posting_date: '' };
  const pick = function(field) { return has(input, field) ? text(input[field]) : text(existing && existing[field]); };
  const status = key(pick('amount_status'));
  if (status && status !== 'estimated') throw new Error('Amount status must be estimated or blank.');
  let baseItem = pick('base_item_id');
  if (baseItem) {
    const item = readRows(TABLES.cardBase).filter(function(r){ return text(r.base_item_id) === baseItem; })[0];
    if (!item || key(item.account_id) !== cardAccount) {
      if (has(input, 'base_item_id') && baseItem !== text(existing && existing.base_item_id)) throw new Error('That base charge does not belong to this card.');
      baseItem = '';
    }
  }
  const posted = pick('card_posting_date');
  return { amount_status: status, base_item_id: baseItem, card_posting_date: posted ? strictDate(posted, 'Posting date is not a valid date.') : '' };
}
function cardBillsFor(account) {
  return readRows(TABLES.cardBills).filter(function(b){ return key(b.account_id) === account; }).sort(function(a, b){ return text(a.bill_date) < text(b.bill_date) ? -1 : 1; });
}
function billingDate(tx) { return isoDate(tx.card_posting_date) || isoDate(tx.transaction_date); }
function checkAfterOpeningBill(account, date) {
  const opening = cardBillsFor(account).filter(function(b){ return key(b.kind) === 'opening'; })[0];
  if (!opening) throw new Error('This card has not started yet. Add its opening bill first.');
  if (date <= text(opening.bill_date)) throw new Error('This purchase is already in the opening bill of ' + text(opening.bill_date) + '. If the bank posted it later, add the posting date.');
}

function addTransaction(input) { return withLock(function() { return appendTransaction(input); }); }
// The caller holds the script lock, so the check for a repeated id and the new row cannot be split by another entry.
function appendTransaction(input) {
  const tx = normalizeTransaction(input, false, null);
  if (findRowByValue(ensureSheet(TABLES.transactions, HEADERS.Workbook), 1, tx.transaction_id)) throw new Error('This transaction is already recorded.');
  return appendObject(TABLES.transactions, HEADERS.Workbook, tx);
}
function updateTransaction(id, input) {
  const sh = ensureSheet(TABLES.transactions, HEADERS.Workbook); const row = findRowByValue(sh, 1, id); if (!row) throw new Error('Transaction not found.');
  const old = readRows(TABLES.transactions).filter(function(t){ return String(t.transaction_id) === String(id); })[0];
  if (old && old.transaction_type === 'receivable_out') {
    const settlements = readRows(TABLES.transactions).filter(function(t){ return t.receivable_id === old.receivable_id && t.transaction_type === 'receivable_settlement'; });
    if (settlements.length) throw new Error('A receivable with settlements cannot be edited from Recent Transactions. Edit metadata or remove settlements first.');
  }
  const tx = normalizeTransaction(Object.assign({}, input, { transaction_id:id, created_timestamp: old ? old.created_timestamp : nowIso() }), true, old);
  if (old) {
    tx.migration_notes = text(input.migration_notes) || text(old.migration_notes);
    if (!tx.cost_centre) tx.cost_centre = text(old.cost_centre);
    if (!tx.behaviour) tx.behaviour = text(old.behaviour);
  }
  if (tx.transaction_type === 'receivable_settlement') {
    const available = outstandingFor(tx.receivable_id) + (old && old.transaction_type === 'receivable_settlement' && old.receivable_id === tx.receivable_id ? number(old.amount) : 0);
    if (number(tx.amount) > available) throw new Error('Settlement cannot exceed outstanding principal.');
  }
  const updated = updateObjectAt(sh, row, HEADERS.Workbook, tx);
  if (old && old.receivable_id) refreshReceivableStatus(old.receivable_id);
  if (tx.receivable_id) refreshReceivableStatus(tx.receivable_id);
  return updated;
}
function deleteTransaction(id) {
  const sh = ensureSheet(TABLES.transactions, HEADERS.Workbook); const all = readRows(TABLES.transactions); const tx = all.filter(function(t){ return String(t.transaction_id) === String(id); })[0]; if (!tx) throw new Error('Transaction not found.');
  if (tx.transaction_type === 'receivable_out' && all.some(function(t){ return t.receivable_id === tx.receivable_id && t.transaction_type === 'receivable_settlement'; })) throw new Error('Delete settlements before deleting the original receivable.');
  const row = findRowByValue(sh, 1, id); sh.deleteRow(row);
  if (tx.transaction_type === 'receivable_out') {
    const rsh = ensureSheet(TABLES.receivables, HEADERS.Receivables); const rrow = findRowByValue(rsh, 1, tx.receivable_id); if (rrow) rsh.deleteRow(rrow);
  } else if (tx.receivable_id) { refreshReceivableStatus(tx.receivable_id); }
  return id;
}
function recordReimbursement(id, input) {
  const sh = ensureSheet(TABLES.transactions, HEADERS.Workbook); const rows = readRows(TABLES.transactions); const tx = rows.filter(function(t){ return String(t.transaction_id) === String(id); })[0];
  if (!tx || tx.transaction_type !== 'split_bill') throw new Error('Split Bill transaction not found.');
  tx.reimbursement_status = 'reimbursed'; tx.reimbursement_date = isoDate(input.reimbursement_date) || isoDate(new Date());
  const allAccounts = configuredAllValues(TABLES.accounts,'account_id');
  tx.reimbursement_account_id = key(input.reimbursement_account_id || (isCard(allAccounts[key(tx.account_id)]) ? tx.reimbursement_account_id : tx.account_id));
  if (!tx.reimbursement_account_id || isCard(allAccounts[tx.reimbursement_account_id])) throw new Error('Choose the bank or cash account that received the money.');
  tx.reimbursement_amount = number(input.reimbursement_amount) || number(tx.reimbursable_amount); tx.last_updated_timestamp = nowIso();
  return updateObjectAt(sh, findRowByValue(sh,1,id), HEADERS.Workbook, tx);
}

function createReceivable(input) {
  return withLock(function() {
    const amount = number(input.original_amount || input.amount); if (!(amount > 0)) throw new Error('Receivable amount must be greater than zero.');
    const reference = text(input.short_reference); if (!reference) throw new Error('Short reference is required.');
    const account = key(input.source_account_id || input.account_id); const accounts = configuredValues(TABLES.accounts,'account_id');
    if (!accounts[account] || !(accounts[account].allow_receivable_transactions === true || key(accounts[account].allow_receivable_transactions) === 'true')) throw new Error('Selected account is not enabled for receivable activity.');
    const rec = {
      receivable_id: text(input.receivable_id) || newId('recv'), short_reference: reference, origination_date: isoDate(input.origination_date || input.transaction_date),
      original_amount: amount, source_account_id: account, due_date: isoDate(input.due_date), status: 'Open', notes: text(input.notes), created_source: 'app'
    };
    appendObject(TABLES.receivables, HEADERS.Receivables, rec);
    const tx = appendTransaction({ transaction_type:'receivable_out', transaction_date:rec.origination_date, amount:amount, account_id:account, receivable_id:rec.receivable_id, note:reference, source:'app' });
    return { receivable: rec, transaction: tx };
  });
}
function outstandingFor(receivableId) {
  const rec = readRows(TABLES.receivables).filter(function(r){ return r.receivable_id === receivableId; })[0]; if (!rec) throw new Error('Receivable not found.');
  const settlements = readRows(TABLES.transactions).filter(function(t){ return t.receivable_id === receivableId && t.transaction_type === 'receivable_settlement'; }).reduce(function(s,t){ return s + number(t.amount); }, 0);
  return Math.max(0, number(rec.original_amount) - settlements);
}
function refreshReceivableStatus(receivableId) {
  const sh = ensureSheet(TABLES.receivables, HEADERS.Receivables); const row = findRowByValue(sh,1,receivableId); if (!row) return;
  const rec = readRows(TABLES.receivables).filter(function(r){ return r.receivable_id === receivableId; })[0]; const outstanding = outstandingFor(receivableId);
  rec.status = outstanding === 0 ? 'Settled' : (outstanding < number(rec.original_amount) ? 'Partially Paid' : 'Open'); updateObjectAt(sh,row,HEADERS.Receivables,rec);
}
function recordReceivableSettlement(input) {
  const id = text(input.receivable_id); if (!id) throw new Error('Select a receivable.');
  const amount = number(input.amount); const outstanding = outstandingFor(id); if (!(amount > 0) || amount > outstanding) throw new Error('Settlement cannot exceed outstanding principal.');
  const tx = appendTransaction({ transaction_type:'receivable_settlement', transaction_date:input.transaction_date || input.date, amount:amount, account_id:input.account_id, receivable_id:id, note:text(input.note), source:'app' });
  refreshReceivableStatus(id); return tx;
}
function updateReceivableMetadata(id, updates) {
  const sh = ensureSheet(TABLES.receivables, HEADERS.Receivables); const row = findRowByValue(sh,1,id); if (!row) throw new Error('Receivable not found.');
  const rec = readRows(TABLES.receivables).filter(function(r){ return r.receivable_id === id; })[0];
  if (updates.short_reference !== undefined) rec.short_reference = text(updates.short_reference);
  if (updates.due_date !== undefined) rec.due_date = isoDate(updates.due_date);
  if (updates.notes !== undefined) rec.notes = text(updates.notes);
  updateObjectAt(sh,row,HEADERS.Receivables,rec); return rec;
}

function saveAccountBalance(input) {
  const month = monthKey(input.reporting_month), account = key(input.account_id); if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Reporting month must be YYYY-MM.');
  const accounts = configuredValues(TABLES.accounts,'account_id'); if (!accounts[account]) throw new Error('Account not found.');
  if (isCard(accounts[account])) throw new Error('A credit card has a bill, not a balance. Use Check the bill.');
  const obj = { reporting_month: month, account_id: account, actual_balance: strictNumber(input.actual_balance, 'Enter the actual balance as a number.'), balance_observed_date: isoDate(input.balance_observed_date), source: text(input.source) || 'banking_app', status: 'confirmed', notes: text(input.notes) };
  const sh = ensureSheet(TABLES.balances, HEADERS.AccountBalances); const rows = readRows(TABLES.balances); const existing = rows.find(function(r){ return r.reporting_month === month && r.account_id === account; });
  if (existing) { const row = rows.indexOf(existing) + 2; return updateObjectAt(sh,row,HEADERS.AccountBalances,obj); }
  return appendObject(TABLES.balances, HEADERS.AccountBalances,obj);
}
function valuationKeyMatch(v, x) { return v.reporting_month === x.reporting_month && v.instrument_id === x.instrument_id && v.value_type === x.value_type && v.status === x.status; }
function saveValuation(input) {
  const obj = {
    valuation_id: text(input.valuation_id) || newId('val'), reporting_month: monthKey(input.reporting_month), instrument_id: key(input.instrument_id), value_type: key(input.value_type),
    amount: strictNumber(input.amount, 'Enter the value as a number.'), source: text(input.source) || 'app_display', status: key(input.status) || 'provisional', value_observed_date: isoDate(input.value_observed_date),
    statement_received_date: isoDate(input.statement_received_date), replaces_valuation_id: text(input.replaces_valuation_id), notes: text(input.notes)
  };
  if (!/^\d{4}-\d{2}$/.test(obj.reporting_month) || !obj.instrument_id || !obj.value_type) throw new Error('Valuation month, instrument and value type are required.');
  const instruments = configuredValues(TABLES.instruments,'instrument_id'); if (!instruments[obj.instrument_id]) throw new Error('Instrument not found.');
  if (obj.amount < 0) throw new Error('The value cannot be negative.');
  const sh = ensureSheet(TABLES.valuations, HEADERS.Asset_Valuations); const rows = readRows(TABLES.valuations); const existing = rows.find(function(r){ return valuationKeyMatch(r,obj); });
  if (existing) { obj.valuation_id = existing.valuation_id; return updateObjectAt(sh, rows.indexOf(existing)+2, HEADERS.Asset_Valuations, obj); }
  return appendObject(TABLES.valuations, HEADERS.Asset_Valuations, obj);
}
function confirmValuation(input) {
  input.status = 'confirmed'; input.source = input.source || 'bank_statement'; input.statement_received_date = input.statement_received_date || isoDate(new Date());
  return saveValuation(input);
}
function saveMonthSnapshot(month, status, rows) {
  month = monthKey(month);
  if (!/^\d{4}-\d{2}$/.test(String(month || ''))) throw new Error('Reporting month is required for snapshot.');
  if (['provisional_closed','confirmed_closed'].indexOf(key(status)) < 0) throw new Error('Invalid snapshot status.');
  if (!rows || !rows.length) throw new Error('Snapshot rows are required.');
  // Every amount is checked before the saved rows of the month are removed.
  const amounts = rows.map(function(r) { return strictNumber(r.amount, 'The snapshot has no valid amount for ' + (text(r.instrument_id) || 'one of the rows') + '.'); });
  const sh = ensureSheet(TABLES.snapshots, HEADERS.Portfolio_Snapshots); const existing = readRows(TABLES.snapshots);
  for (let i = existing.length - 1; i >= 0; i--) { if (existing[i].reporting_month === month) sh.deleteRow(i + 2); }
  rows.forEach(function(r, i) {
    appendObject(TABLES.snapshots, HEADERS.Portfolio_Snapshots, {
      snapshot_id: text(r.snapshot_id) || newId('snap'), reporting_month: month, instrument_id: key(r.instrument_id), amount: amounts[i],
      value_basis: key(r.value_basis) || 'compiled_month_end', status: key(status), source_reference: text(r.source_reference), notes: text(r.notes)
    });
  });
  return rows.length;
}

/* Credit cards */
function cardAccount(id) {
  const account = key(id);
  if (!isCard(configuredValues(TABLES.accounts,'account_id')[account])) throw new Error('Select a valid credit card.');
  return account;
}
/**
 * Adds or corrects a bill. charges: [{ base_item_id, amount }] are base charges the owner ticked, or the real interest and
 * fees. Each is recorded as a purchase on the bill date with id tx_<bill_id>_<base_item_id>, so it can only exist once.
 */
function saveCardBill(input) { return withLock(function() { return writeCardBill(input); }); }
function writeCardBill(input) {
  const account = cardAccount(input.account_id), bills = cardBillsFor(account), id = text(input.bill_id);
  const existing = id ? bills.filter(function(b){ return text(b.bill_id) === id; })[0] : null;
  if (id && !existing) throw new Error('Bill not found for this card.');
  const kind = existing ? key(existing.kind) : (key(input.kind) || 'bill');
  if (['opening','bill'].indexOf(kind) < 0) throw new Error('Bill kind must be opening or bill.');
  const opening = bills.filter(function(b){ return key(b.kind) === 'opening'; })[0];
  if (kind === 'opening' && opening && !existing) throw new Error('This card already has an opening bill.');
  if (kind === 'bill' && !opening) throw new Error('This card has not started yet. Add its opening bill first.');

  const date = strictDate(input.bill_date, 'Bill date is required.');
  const due = strictDate(input.due_date, 'Pay-by date is required.');
  if (due < date) throw new Error('The pay-by date cannot be before the bill date.');
  const total = strictNumber(input.total_amount, 'Bill total is required.');
  const minimumSent = text(input.minimum_due) !== '';
  const minimum = minimumSent ? strictNumber(input.minimum_due, 'Minimum payment must be a number.') : '';
  if (minimumSent && minimum < 0) throw new Error('Minimum payment cannot be negative.');
  if (kind === 'opening' && !minimumSent) throw new Error('Enter what is left of the minimum payment.');
  if (kind === 'opening' && total < 0) throw new Error('An opening bill cannot be negative.');

  const others = bills.filter(function(b){ return !existing || text(b.bill_id) !== id; });
  if (others.some(function(b){ return text(b.bill_date) === date; })) throw new Error('This card already has a bill on that date.');
  if (kind === 'bill' && date < text(opening.bill_date)) throw new Error('A bill must be later than the opening bill.');
  if (existing) {
    const old = text(existing.bill_date);
    others.forEach(function(b) {
      if ((text(b.bill_date) < old) !== (text(b.bill_date) < date)) throw new Error('The bill date must stay between the bills before and after it.');
    });
  }

  const sh = ensureSheet(TABLES.transactions, HEADERS.Workbook), rows = readRows(TABLES.transactions);
  if (kind === 'opening' && rows.some(function(t){ return key(t.account_id) === account && ['expense','split_bill','card_refund'].indexOf(key(t.transaction_type)) >= 0 && billingDate(t) <= date; })) {
    throw new Error('There are purchases on or before that date. They would count twice.');
  }

  const billId = id || newId('bill'), prefix = 'tx_' + billId + '_', oldDate = existing ? text(existing.bill_date) : date;
  // Everything is checked before the first row is written.
  const items = {}; readRows(TABLES.cardBase).forEach(function(r){ items[text(r.base_item_id)] = r; });
  const seen = {};
  const charges = (input.charges || []).map(function(c) {
    const item = items[text(c.base_item_id)];
    if (!item || key(item.account_id) !== account) throw new Error('That base charge does not belong to this card.');
    if (kind === 'opening') throw new Error('An opening bill has no separate charges.');
    if (seen[item.base_item_id]) throw new Error('A base charge can be added once per bill.');
    seen[item.base_item_id] = true;
    const txId = prefix + text(item.base_item_id), old = rows.filter(function(t){ return text(t.transaction_id) === txId; })[0] || null;
    const tx = normalizeTransaction({
      transaction_id: txId, created_timestamp: old ? old.created_timestamp : '', transaction_type: 'expense', transaction_date: date, amount: strictNumber(c.amount, 'Enter an amount for ' + text(item.display_name) + '.'),
      account_id: account, category_id: item.category_id, note: old ? old.note : text(item.display_name), source: 'app', base_item_id: item.base_item_id, amount_status: '', card_posting_date: ''
    }, !!old, old);
    return { row: old ? rows.indexOf(old) : -1, tx: tx };
  });

  const bill = { bill_id: billId, account_id: account, bill_date: date, due_date: due, total_amount: total, minimum_due: minimum, kind: kind, last_updated_timestamp: nowIso(), notes: has(input, 'notes') ? text(input.notes) : text(existing && existing.notes) };
  const bsh = ensureSheet(TABLES.cardBills, HEADERS.Card_Bills);
  if (existing) updateObjectAt(bsh, findRowByValue(bsh, 1, billId), HEADERS.Card_Bills, bill); else appendObject(TABLES.cardBills, HEADERS.Card_Bills, bill);

  if (oldDate !== date) {
    rows.forEach(function(t) {
      const txId = text(t.transaction_id);
      if (txId.indexOf(prefix) !== 0 || seen[txId.slice(prefix.length)] || billingDate(t) !== oldDate) return;
      if (isoDate(t.transaction_date) === oldDate) { t.transaction_date = date; t.reporting_month = reportingMonthFromDate(date); }
      if (isoDate(t.card_posting_date) === oldDate) t.card_posting_date = date;
      t.last_updated_timestamp = nowIso();
      updateObjectAt(sh, findRowByValue(sh, 1, txId), HEADERS.Workbook, t);
    });
  }
  const saved = charges.map(function(c) {
    if (c.row >= 0) return updateObjectAt(sh, findRowByValue(sh, 1, c.tx.transaction_id), HEADERS.Workbook, c.tx);
    return appendObject(TABLES.transactions, HEADERS.Workbook, c.tx);
  });
  return { bill: bill, transactions: saved };
}
function saveCardBase(input) { return withLock(function() { return writeCardBase(input); }); }
function writeCardBase(input) {
  const sh = ensureSheet(TABLES.cardBase, HEADERS.Card_Base), id = text(input.base_item_id);
  const existing = id ? readRows(TABLES.cardBase).filter(function(r){ return text(r.base_item_id) === id; })[0] : null;
  if (id && !existing) throw new Error('Base charge not found.');
  const account = cardAccount(input.account_id || (existing && existing.account_id));
  if (existing && key(existing.account_id) !== account) throw new Error('A base charge cannot move to another card. Stop this one and add a new one.');
  const kind = key(input.kind); if (CARD_BASE_KINDS.indexOf(kind) < 0) throw new Error('Select what kind of base charge this is.');
  const name = text(input.display_name); if (!name) throw new Error('Enter a name.');
  const amount = kind === 'fee' && text(input.amount) === '' ? 0 : strictNumber(input.amount, 'Enter an amount.');
  if (amount < 0 || (amount === 0 && kind !== 'fee')) throw new Error('Amount must be greater than zero.');
  const day = text(input.usual_day) === '' ? '' : strictNumber(input.usual_day, 'Usual day must be a number from 1 to 31.');
  if (day !== '' && (day < 1 || day > 31 || day !== Math.floor(day))) throw new Error('Usual day must be a number from 1 to 31.');
  const start = monthKey(input.start_month), end = monthKey(input.end_month), month = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!month.test(start)) throw new Error('First month is required.');
  if (end && (!month.test(end) || end < start)) throw new Error('Last month cannot be before the first month.');
  if (kind === 'instalment' && !end) throw new Error('An instalment needs a last month.');
  const category = key(input.category_id), config = configuredValues(TABLES.categories,'category_id')[category];
  if (!config || key(config.transaction_type || 'expense') !== 'expense' || category === 'credit_card') throw new Error('Select a valid category.');
  const status = key(input.amount_status); if (status && status !== 'estimated') throw new Error('Amount status must be estimated or blank.');
  const item = {
    base_item_id: id || newId('base'), account_id: account, kind: kind, display_name: name, amount: amount, usual_day: day, start_month: start, end_month: end, category_id: category, amount_status: status,
    active: has(input, 'active') ? !(input.active === false || key(input.active) === 'false') : (existing ? existing.active : true), notes: has(input, 'notes') ? text(input.notes) : text(existing && existing.notes)
  };
  if (existing) return updateObjectAt(sh, findRowByValue(sh, 1, id), HEADERS.Card_Base, item);
  return appendObject(TABLES.cardBase, HEADERS.Card_Base, item);
}
function deactivateCardBase(id) {
  return withLock(function() {
    const sh = ensureSheet(TABLES.cardBase, HEADERS.Card_Base), item = readRows(TABLES.cardBase).filter(function(r){ return text(r.base_item_id) === text(id); })[0];
    if (!text(id) || !item) throw new Error('Base charge not found.');
    item.active = false;
    return updateObjectAt(sh, findRowByValue(sh, 1, text(id)), HEADERS.Card_Base, item);
  });
}
function saveCardLimit(amount) {
  const limit = strictNumber(amount, 'Enter a limit.'); if (!(limit > 0)) throw new Error('The limit must be greater than zero.');
  return withLock(function() {
    const sh = getSheet(TABLES.settings), headers = sh.getDataRange().getValues()[0].map(key), keyCol = headers.indexOf('key') + 1, valueCol = headers.indexOf('value') + 1;
    if (!keyCol || !valueCol) throw new Error('The Settings sheet needs the columns key and value.');
    let row = findRowByValue(sh, keyCol, 'card_extras_limit');
    if (!row) { row = sh.getLastRow() + 1; sh.getRange(row, keyCol).setValue('card_extras_limit'); }
    sh.getRange(row, valueCol).setValue(limit);
    return limit;
  });
}
