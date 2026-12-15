// All amounts and names invented here. Use the browser's analysis month.
export function synthetic(month) {
  const shift = offset => {
    const [year, m] = month.split('-').map(Number)
    return new Date(Date.UTC(year, m - 1 + offset, 1)).toISOString().slice(0, 7)
  }
  const accounts = ['bni_saving', 'wallet'].map((account_id, i) => ({
    account_id, display_name: i ? 'Pocket Wallet' : 'BNI Saving', account_type:'cash', institution: i?'Cash':'BNI',
    active:true, include_in_liquid_cash:true, include_in_quick_sum:!i, allow_receivable_transactions:true
  }))
  const instruments = ['luna','orbit'].map(instrument_id => ({
    instrument_id, display_name:'Demo '+instrument_id, active:true, institution:'BRI', asset_group:'market',
    valuation_method:'manual_market_value', required_for_month_close:true,
    include_in_total_portfolio:true, plan_category_id:instrument_id
  }))
  const categories = ['salary','bonus','food','cash_unaccounted','cash_withdrawal','holiday'].map((category_id,i)=>({
    category_id, display_name:'Demo '+category_id, active:true, transaction_type:i<2?'income':'expense',
    cost_centre:i<2?'Work':i===2?'Home':'Leisure', allow_transaction_entry:true,
    include_in_expense_filter:i>=2, include_in_budget_analysis:true, include_in_spending_rate:true
  }))
  const data = {
    config:{accounts,instruments,categories}, settings:{forecast_end_period:shift(24)},
    monthlyPlan:[], transactions:[], portfolioSnapshots:[], accountBalances:[], assetValuations:[],
    receivables:[{receivable_id:'demo',short_reference:'Kite',original_amount:90000,
      source_account_id:'bni_saving',origination_date:month+'-01',status:'Partially Paid'}]
  }
  for(let i=-14;i<=24;i++){
    const reporting_month=shift(i), day=reporting_month+'-01'
    for(const [section,category_id,planned_amount,plan_classification] of [
      ['income','salary',8000000,'fixed'],['income','bonus',500000,'variable'],
      ['expenses','food',1200000,'regular'],['investments','luna',300000,'regular'],
      ['sinking','holiday',100000,'setaside'],['sinking','holiday',(i+15)*100000,'closing']
    ]) data.monthlyPlan.push({reporting_month,section,category_id,planned_amount,plan_classification,active:true})
    if(i>0) continue
    for(const {account_id} of accounts){
      const actual_balance=account_id==='wallet'?200000:6500000
      data.accountBalances.push({reporting_month,account_id,actual_balance,balance_observed_date:day,status:'confirmed'})
      if(i<0)data.portfolioSnapshots.push({reporting_month,instrument_id:account_id,amount:actual_balance,status:'confirmed_closed'})
    }
    for(const {instrument_id} of instruments){
      const amount=5000000+100000*i
      data.assetValuations.push({reporting_month,instrument_id,amount,value_type:'market_value',value_observed_date:day,status:i?'confirmed':'provisional'})
      if(i<0)data.portfolioSnapshots.push({reporting_month,instrument_id,amount,status:'confirmed_closed',value_basis:'confirmed_valuation'})
    }
    function row(transaction_type,amount,extra){
      data.transactions.push({transaction_id:'demo-'+data.transactions.length,transaction_type,amount,
        reporting_month,transaction_date:day,account_id:'bni_saving',source:'synthetic',...extra})
    }
    row('income',8000000,{category_id:'salary'})
    row('expense',650000,{category_id:'food',cost_centre:'Home'})
    row('investment',300000,{instrument_id:'luna'})
    row('transfer',50000,{account_id:'',from_account_id:'bni_saving',to_account_id:'wallet'})
    row('reallocation',20000,{account_id:'',from_instrument_id:'orbit',to_instrument_id:'luna'})
    row('split_bill',60000,{category_id:'food',my_share:40000,reimbursable_amount:20000,
      reimbursement_status:i?'reimbursed':'pending',reimbursement_date:i?day:'',
      reimbursement_amount:i?20000:0,reimbursement_account_id:'bni_saving'})
    if(!i){
      row('receivable_out',90000,{receivable_id:'demo'})
      row('receivable_settlement',30000,{receivable_id:'demo'})
    }
  }
  return data
}

// Isolated comparison input. Never changes the default staging dataset.
export function monthlyCases() {
  const month='2026-12', d=synthetic(month)
  const food=d.config.categories.find(c=>c.category_id==='food')
  food.include_in_spending_composition=true
  d.config.categories.push(
    {...food,category_id:'gold_instalment',cost_centre:'committed_investment',
      include_in_spending_composition:false,include_in_spending_rate:false},
    {category_id:'demo_yield',transaction_type:'income',active:true,
      include_in_investment_earnings:true,allow_transaction_entry:false})
  const tx=d.transactions.filter(t=>t.reporting_month===month)
  Object.assign(tx.find(t=>t.transaction_type==='split_bill'),{
    reimbursement_status:'reimbursed',reimbursement_amount:20000,
    reimbursement_date:month+'-12',reimbursement_account_id:'wallet'})
  tx.find(t=>t.transaction_type==='transfer').transaction_date=month+'-10'
  for(const actual_balance of [180000,200000])
    d.accountBalances.push({account_id:'wallet',reporting_month:month,actual_balance,
      balance_observed_date:month+'-08',status:'confirmed'})
  for(const [section,category_id,planned_amount,plan_classification] of [
    ['sinking','holiday',-50000,'draw'],['investments','gold_instalment',100000,'regular'],
    ['income','demo_yield',91000,'variable']])
    d.monthlyPlan.push({section,category_id,planned_amount,plan_classification,reporting_month:month,active:true})
  for(const [transaction_type,category_id,amount] of [
    ['expense','gold_instalment',100000],['income','demo_yield',91000],
    ['transfer','',1000],['transfer','',2000]])
    d.transactions.push({transaction_type,category_id,amount,transaction_id:'extra-'+amount,
      reporting_month:month,transaction_date:month+'-01',source:'synthetic',
      ...(transaction_type==='transfer'?{from_account_id:'bni_saving',to_account_id:'wallet'}:{account_id:'bni_saving'})})
  return d
}
