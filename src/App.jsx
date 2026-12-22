import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './supabaseClient'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import ButtonGroup from 'react-bootstrap/ButtonGroup'
import Card from 'react-bootstrap/Card'
import Form from 'react-bootstrap/Form'
import InputGroup from 'react-bootstrap/InputGroup'
import Nav from 'react-bootstrap/Nav'
import Modal from 'react-bootstrap/Modal'
import ProgressBar from 'react-bootstrap/ProgressBar'
import Tab from 'react-bootstrap/Tab'
import Tabs from 'react-bootstrap/Tabs'
import Table from 'react-bootstrap/Table'
import Toast from 'react-bootstrap/Toast'
import ToastContainer from 'react-bootstrap/ToastContainer'
import { ResponsiveSankey } from '@nivo/sankey'
import { Typeahead } from 'react-bootstrap-typeahead'
import DatePicker from 'react-datepicker'

const blank = { email: '', password: '' }
const VIEW_PATHS = { cards: '/cards', transactions: '/transactions', spend: '/spend', plan: '/plan', todo: '/todo', cashback: '/cashback', cashflow: '/cashflow', settings: '/settings' }
const PATH_VIEWS = Object.fromEntries(Object.entries(VIEW_PATHS).map(([view, path]) => [path, view]))

const ACCOUNT_CURRENCIES = [
  { code: 'USD', label: 'US Dollar' }, { code: 'EUR', label: 'Euro' }, { code: 'GBP', label: 'British Pound' },
  { code: 'CAD', label: 'Canadian Dollar' }, { code: 'AUD', label: 'Australian Dollar' }, { code: 'INR', label: 'Indian Rupee' },
  { code: 'JPY', label: 'Japanese Yen' }, { code: 'CHF', label: 'Swiss Franc' }, { code: 'SGD', label: 'Singapore Dollar' },
]


const defaultTransaction = (type = 'misc', statementMonth = new Date().toISOString().slice(0, 7), cashflowMonth = new Date().toISOString().slice(0, 7)) => ({ type, name: '', notes: '', recurring: false, date: new Date().toISOString().slice(0, 10), amount: '', statementMonth, cashflowMonth, cashbackCategoryId: '' })

const preferredStatementMonthForCard = (card) => card?.default_statement_month ? card.default_statement_month.slice(0, 7) : formatIsoMonth(statementPeriods(card?.statement_day, new Date()).currentDate)

const CARD_COLORS = [
  { name: 'Ocean', value: '#2563eb' }, { name: 'Sky', value: '#0284c7' }, { name: 'Cyan Blue', value: '#0891b2' }, { name: 'Aqua', value: '#48cae4' }, { name: 'Pacific Blue', value: '#0077b6' }, { name: 'Teal', value: '#0f766e' },
  { name: 'Emerald', value: '#059669' }, { name: 'Lime', value: '#65a30d' }, { name: 'Amber', value: '#d97706' }, { name: 'Gold', value: '#b8860b' },
  { name: 'Orange', value: '#ea580c' }, { name: 'Rose', value: '#e11d48' }, { name: 'Pink', value: '#db2777' },
  { name: 'Violet', value: '#7c3aed' }, { name: 'Indigo', value: '#4f46e5' }, { name: 'Slate', value: '#475569' }, { name: 'White', value: '#ffffff' },
]

const TRANSACTION_TYPES = [
  { value: 'subscription', label: 'Subscription', emoji: '🔁' },
  { value: 'grocery', label: 'Grocery', emoji: '🛒' },
  { value: 'shopping', label: 'Shopping', emoji: '🛍️' },
  { value: 'misc', label: 'Misc', emoji: '✨' },
  { value: 'rent', label: 'Rent', emoji: '🏠' },
  { value: 'supplies', label: 'Supplies', emoji: '📦' },
  { value: 'utilities', label: 'Utilities', emoji: '💡' },
  { value: 'travel', label: 'Travel', emoji: '✈️' },
  { value: 'food', label: 'Food', emoji: '🍽️' },
  { value: 'remit', label: 'Remit', emoji: '💸' },
  { value: 'cashback', label: 'Cashback', emoji: '💰' },
  { value: 'car', label: 'Car', emoji: '🚗' },
]


const SPEND_TYPES = TRANSACTION_TYPES.filter((type) => ['grocery', 'shopping', 'food', 'misc'].includes(type.value))
const useTransactionCategories = () => TRANSACTION_TYPES
const CASHFLOW_MONTHS = 12
const blankActivityFilters = { description: '', notes: '', amount: '', amountSign: '', dateFrom: '', dateTo: '', statementMonth: '', cashflowMonth: '', cardId: '', category: '' }
const defaultLedgerForm = (accountId = '') => ({ accountId, description: '', category: 'misc', notes: '', date: new Date().toISOString().slice(0, 10), cashflowMonth: '', cashflowAmount: '', realizedAmount: '', plannedAmount: '', recurring: false })
export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('signin')
  const [credentials, setCredentials] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [protectedBusy, setProtectedBusy] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const activeView = PATH_VIEWS[location.pathname] || 'cards'
  const setActiveView = (view) => navigate(VIEW_PATHS[view] || VIEW_PATHS.cards)
  const [notice, setNotice] = useState(null)
  const [result, setResult] = useState(null)
  const [cards, setCards] = useState([])
  const [transactionTypesVersion, setTransactionTypesVersion] = useState(0)
  const [cardsLoading, setCardsLoading] = useState(false)
  const [cashbackCategories, setCashbackCategories] = useState([])
  const [cardCashbackAssignments, setCardCashbackAssignments] = useState([])
  const [cardName, setCardName] = useState('')
  const [cardColor, setCardColor] = useState(CARD_COLORS[0].value)
  const [cardDefaultCategory, setCardDefaultCategory] = useState('misc')
  const [cardStatementDay, setCardStatementDay] = useState('')
  const [cardDueDay, setCardDueDay] = useState('')
  const [cardNoForex, setCardNoForex] = useState(false)
  const [selectedCardImageUrl, setSelectedCardImageUrl] = useState('')
  const [selectedCardName, setSelectedCardName] = useState('')
  const [selectedCardNumberLast4, setSelectedCardNumberLast4] = useState('')
  const [addCardOpen, setAddCardOpen] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [cardBusy, setCardBusy] = useState(false)
  const [cardActionId, setCardActionId] = useState(null)
  const [selectedCardId, setSelectedCardId] = useState(null)
  const [statementMonthFilter, setStatementMonthFilter] = useState('')
  const [selectedCardColor, setSelectedCardColor] = useState(CARD_COLORS[0].value)
  const [selectedCardDefaultCategory, setSelectedCardDefaultCategory] = useState('misc')
  const [selectedCardStatementDay, setSelectedCardStatementDay] = useState('')
  const [selectedCardDueDay, setSelectedCardDueDay] = useState('')
  const [selectedCardNoForex, setSelectedCardNoForex] = useState(false)
  const [selectedCardDefaultStatementMonth, setSelectedCardDefaultStatementMonth] = useState('')
  const [defaultMonthBusy, setDefaultMonthBusy] = useState(false)
  const [transactions, setTransactions] = useState([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [transactionForm, setTransactionForm] = useState(defaultTransaction)
  const [transactionBusy, setTransactionBusy] = useState(false)
  const [colorBusy, setColorBusy] = useState(false)
  const [allTransactions, setAllTransactions] = useState([])
  const [allTransactionsLoading, setAllTransactionsLoading] = useState(false)
  const [activityTransactions, setActivityTransactions] = useState([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityFilters, setActivityFilters] = useState(blankActivityFilters)
  const [categoryLimits, setCategoryLimits] = useState({})
  const [spendMonth, setSpendMonth] = useState(() => formatIsoMonth(new Date()))
  const [cashflowMonth, setCashflowMonth] = useState(() => formatIsoMonth(new Date()))
  const [todoMonth, setTodoMonth] = useState(() => formatIsoMonth(new Date()))
  const [limitsLoading, setLimitsLoading] = useState(false)
  const [limitsOpen, setLimitsOpen] = useState(false)
  const [limitsBusy, setLimitsBusy] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState(null)
  const [editTransactionForm, setEditTransactionForm] = useState(defaultTransaction())
  const [editBusy, setEditBusy] = useState(false)
  const [bankAccounts, setBankAccounts] = useState([])
  const [bankLedger, setBankLedger] = useState([])
  const [bankLoading, setBankLoading] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [accountForm, setAccountForm] = useState({ name: '', accountNumber: '', routingNumber: '', startingBalance: '', minimumBalance: '', currency: 'USD', makeCurrent: '' })
  const [accountBusy, setAccountBusy] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferBusy, setTransferBusy] = useState(false)
  const [transferForm, setTransferForm] = useState({ sourceAccountId: '', destinationAccountId: '', description: 'Account transfer', date: new Date().toISOString().slice(0, 10), amount: '', kind: 'realized' })
  const [editingAccount, setEditingAccount] = useState(null)
  const [selectedAccountId, setSelectedAccountId] = useState(null)
  const [planMonth, setPlanMonth] = useState(() => formatIsoMonth(new Date()))
  const [ledgerForm, setLedgerForm] = useState(defaultLedgerForm)
  const [editingLedger, setEditingLedger] = useState(null)
  const [ledgerBusy, setLedgerBusy] = useState(false)
  const [ledgerFormOpen, setLedgerFormOpen] = useState(false)
  const [paymentBusy, setPaymentBusy] = useState(false)
  const [recurringCopyBusy, setRecurringCopyBusy] = useState(false)

  const selectedCard = cards.find((card) => card.id === selectedCardId) || null
  const [quickAddCard, setQuickAddCard] = useState(null)
  const [quickAddForm, setQuickAddForm] = useState(defaultTransaction())
  const [quickAddBusy, setQuickAddBusy] = useState(false)
  const [cashbackConfigCard, setCashbackConfigCard] = useState(null)
  const [cashbackInfoCard, setCashbackInfoCard] = useState(null)
  const transactionSuggestions = [...new Set(allTransactions.filter((transaction) => transaction.type === transactionForm.type).map((transaction) => transaction.name))]
  const editTransactionSuggestions = [...new Set(allTransactions.filter((transaction) => transaction.type === editTransactionForm.type).map((transaction) => transaction.name))]

  useEffect(() => {
    if (!PATH_VIEWS[location.pathname]) navigate(VIEW_PATHS.cards, { replace: true })
  }, [location.pathname, navigate])

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setNotice({ type: 'error', text: error.message })
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setLoading(false)
      setResult(null)
    })
    return () => { mounted = false; data.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (session) {
      loadTransactionCategories()
      loadCards()
      loadCashbackData()
      loadAllTransactions()
      loadCategoryLimits()
      loadBankData()
    } else {
      setCards([])
      setCashbackCategories([])
      setCardCashbackAssignments([])
      setAllTransactions([])
      setActivityTransactions([])
      setCategoryLimits({})
      setBankAccounts([])
      setBankLedger([])
    }
  }, [session])

  useEffect(() => {
    if (selectedCardId) loadTransactions(selectedCardId)
    else setTransactions([])
  }, [selectedCardId])

  const loadTransactionCategories = async () => {
    if (!session?.user?.id) return
    const defaults = TRANSACTION_TYPES.map((type, index) => ({ user_id: session.user.id, slug: type.value, label: type.label, emoji: type.emoji, sort_order: index, is_active: true }))
    const seed = await supabase.from('transaction_categories').upsert(defaults, { onConflict: 'user_id,slug', ignoreDuplicates: true })
    if (seed.error) return setNotice({ type: 'error', text: seed.error.message })
    const response = await supabase.from('transaction_categories').select('slug, label, emoji, sort_order').eq('user_id', session.user.id).eq('is_active', true).order('sort_order', { ascending: true })
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    if (response.data?.length) {
      TRANSACTION_TYPES.splice(0, TRANSACTION_TYPES.length, ...response.data.map((item) => ({ value: item.slug, label: item.label, emoji: item.emoji })))
      SPEND_TYPES.splice(0, SPEND_TYPES.length, ...TRANSACTION_TYPES.filter((type) => ['grocery', 'shopping', 'food', 'misc'].includes(type.value)))
      setTransactionTypesVersion((version) => version + 1)
    }
  }

  const loadCashbackData = async () => {
    const [categoriesResponse, assignmentsResponse] = await Promise.all([
      supabase.from('cashback_categories').select('id, name, emoji, percentage, created_at').order('name', { ascending: true }),
      supabase.from('card_cashback_assignments').select('id, card_id, cashback_category_id, starts_on, ends_on, max_cashback, created_at').order('starts_on', { ascending: true }),
    ])
    if (categoriesResponse.error) return setNotice({ type: 'error', text: categoriesResponse.error.message })
    if (assignmentsResponse.error) return setNotice({ type: 'error', text: assignmentsResponse.error.message })
    const categories = categoriesResponse.data || []
    const categoryMap = new Map(categories.map((category) => [category.id, category]))
    setCashbackCategories(categories)
    setCardCashbackAssignments((assignmentsResponse.data || []).map((assignment) => ({ ...assignment, category: categoryMap.get(assignment.cashback_category_id) || null })))
  }

  const loadCards = async () => {
    setCardsLoading(true)
    const response = await supabase.from('credit_cards').select('id, name, card_number_last4, color, default_category, statement_day, due_day, no_forex, image_url, default_statement_month, sort_order, created_at').order('sort_order', { ascending: true }).order('created_at', { ascending: true })
    setCardsLoading(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setCards(orderCardsByStatementDate(response.data || []))
  }

  const loadTransactions = async (cardId) => {
    setTransactionsLoading(true)
    const response = await supabase.from('card_transactions').select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').eq('card_id', cardId).order('transaction_date', { ascending: false }).order('created_at', { ascending: false })
    setTransactionsLoading(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setTransactions(response.data || [])
  }

  const loadAllTransactions = async () => {
    setAllTransactionsLoading(true)
    const response = await supabase.from('card_transactions').select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').order('transaction_date', { ascending: false }).order('created_at', { ascending: false })
    setAllTransactionsLoading(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setAllTransactions(response.data || [])
  }

  const loadBankData = async () => {
    setBankLoading(true)
    const [accountsResponse, ledgerResponse] = await Promise.all([
      supabase.from('bank_accounts').select('id, name, account_number, routing_number, starting_balance, minimum_balance, currency, created_at').order('created_at', { ascending: true }),
      supabase.from('account_ledger_items').select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').order('ledger_date', { ascending: false }).order('created_at', { ascending: false }),
    ])
    setBankLoading(false)
    if (accountsResponse.error) return setNotice({ type: 'error', text: accountsResponse.error.message })
    if (ledgerResponse.error) return setNotice({ type: 'error', text: ledgerResponse.error.message })
    const loadedAccounts = accountsResponse.data || []
    setBankAccounts(loadedAccounts)
    setBankLedger(ledgerResponse.data || [])
    if (!selectedAccountId && loadedAccounts[0]) setSelectedAccountId(loadedAccounts[0].id)
  }

  const openBankAccount = (account) => {
    setSelectedAccountId(account.id)
    setPlanMonth(formatIsoMonth(new Date()))
    setLedgerForm(defaultLedgerForm(account.id))
    setEditingLedger(null)
  }

  const saveBankAccount = async (event) => {
    event.preventDefault()
    const name = accountForm.name.trim()
    const accountNumber = accountForm.accountNumber.trim()
    const routingNumber = accountForm.routingNumber.trim()
    const startingBalance = Number(String(accountForm.startingBalance || 0).replace(/[$,]/g, ''))
    const makeCurrentText = String(accountForm.makeCurrent || '').trim()
    const makeCurrent = makeCurrentText === '' ? null : Number(makeCurrentText.replace(/[$,]/g, ''))
    const currency = accountForm.currency || 'USD'
    const minimumBalance = Number(String(accountForm.minimumBalance || 0).replace(/[$,]/g, ''))
    if (!name || !accountNumber || !routingNumber || !Number.isFinite(startingBalance) || !Number.isFinite(minimumBalance) || (makeCurrent !== null && !Number.isFinite(makeCurrent))) return setNotice({ type: 'error', text: 'Enter an account name, account number, routing number, and valid balances.' })
    const realizedLedgerTotal = editingAccount ? bankLedger.filter((item) => item.account_id === editingAccount.id).reduce((sum, item) => sum + Number(item.realized_amount || 0), 0) : 0
    const adjustedStartingBalance = editingAccount && makeCurrent !== null ? makeCurrent - realizedLedgerTotal : startingBalance
    setAccountBusy(true)
    const values = { name, account_number: accountNumber, routing_number: routingNumber, starting_balance: adjustedStartingBalance, minimum_balance: minimumBalance, currency }
    const response = editingAccount ? await supabase.from('bank_accounts').update(values).eq('id', editingAccount.id).select('id, name, account_number, routing_number, starting_balance, minimum_balance, created_at').single() : await supabase.from('bank_accounts').insert(values).select('id, name, account_number, routing_number, starting_balance, created_at').single()
    setAccountBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setBankAccounts((current) => editingAccount ? current.map((account) => account.id === response.data.id ? response.data : account) : [...current, response.data])
    setAccountForm({ name: '', accountNumber: '', routingNumber: '', startingBalance: '', minimumBalance: '', currency: 'USD', makeCurrent: '' })
    setEditingAccount(null)
    setAddAccountOpen(false)
    setNotice({ type: 'success', text: editingAccount ? 'Bank account details updated.' : 'Bank account added.' })
  }

  const openTransfer = (account) => {
    setTransferForm({ sourceAccountId: account.id, destinationAccountId: '', description: 'Account transfer', date: new Date().toISOString().slice(0, 10), amount: '' })
    setTransferOpen(true)
  }

  const saveTransfer = async (event) => {
    event.preventDefault()
    const source = bankAccounts.find((account) => account.id === transferForm.sourceAccountId)
    const destination = bankAccounts.find((account) => account.id === transferForm.destinationAccountId)
    const amount = Number(String(transferForm.amount || '').replace(/[$,]/g, ''))
    if (!source || !destination || source.id === destination.id) return setNotice({ type: 'error', text: 'Choose two different bank accounts.' })
    if ((source.currency || 'USD') !== (destination.currency || 'USD')) return setNotice({ type: 'error', text: 'Transfers are only available between accounts with the same currency.' })
    if (!transferForm.date || !Number.isFinite(amount) || amount <= 0) return setNotice({ type: 'error', text: 'Enter a date and a transfer amount greater than zero.' })
    setTransferBusy(true)
    setNotice(null)
    const fields = 'id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at'
    const isPlanned = transferForm.kind === 'planned'
    const sourceValues = { account_id: source.id, description: transferForm.description.trim() || 'Account transfer to ' + destination.name, ledger_date: transferForm.date, realized_amount: isPlanned ? 0 : -amount, planned_amount: isPlanned ? -amount : 0, recurring: false }
    const sourceEntry = await supabase.from('account_ledger_items').insert(sourceValues).select(fields).single()
    if (sourceEntry.error) { setTransferBusy(false); return setNotice({ type: 'error', text: sourceEntry.error.message }) }
    const destinationEntry = await supabase.from('account_ledger_items').insert({ ...sourceValues, account_id: destination.id, description: transferForm.description.trim() || 'Account transfer from ' + source.name, realized_amount: isPlanned ? 0 : amount, planned_amount: isPlanned ? amount : 0 }).select(fields).single()
    if (destinationEntry.error) {
      await supabase.from('account_ledger_items').delete().eq('id', sourceEntry.data.id)
      setTransferBusy(false)
      return setNotice({ type: 'error', text: destinationEntry.error.message })
    }
    setBankLedger((current) => [sourceEntry.data, destinationEntry.data, ...current])
    setTransferBusy(false)
    setTransferOpen(false)
    setNotice({ type: 'success', text: 'Transfer recorded in both account ledgers.' })
  }

  const changeLedgerForm = ({ target }) => setLedgerForm((current) => ({ ...current, [target.name]: target.type === 'checkbox' ? target.checked : target.value }))
  const swapLedgerAmounts = () => setLedgerForm((current) => ({ ...current, realizedAmount: current.plannedAmount, plannedAmount: current.realizedAmount }))
  const swapLedgerItemAmounts = async (item) => {
    const response = await supabase.from('account_ledger_items').update({ realized_amount: Number(item.planned_amount || 0), planned_amount: Number(item.realized_amount || 0) }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
    return true
  }

  const realizeLedgerItem = async (item) => {
    const plannedAmount = Number(item.planned_amount || 0)
    if (!item?.id || plannedAmount === 0) return false
    const realizedAmount = Number(item.realized_amount || 0) + plannedAmount
    const response = await supabase.from('account_ledger_items').update({ realized_amount: realizedAmount, planned_amount: 0 }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
    setNotice({ type: 'success', text: (item.description || 'Ledger item') + ' marked as realized.' })
    return true
  }

  const updateTodoLedgerItem = async (item, form) => {
    const plannedAmount = Number(String(form.amount || 0).replace(/[$,]/g, '').trim())
    const description = String(form.name || '').trim()
    if (!form.accountId || !form.date || !description || !Number.isFinite(plannedAmount)) {
      setNotice({ type: 'error', text: 'Enter an account, name, date, and valid amount.' })
      return false
    }
    if (item.source_type === 'card_payment' && plannedAmount !== Number(item.planned_amount || 0)) {
      setNotice({ type: 'error', text: 'Card payment amounts are calculated from statement transactions.' })
      return false
    }
    const response = await supabase.from('account_ledger_items').update({ account_id: form.accountId, description, category: form.category || 'misc', ledger_date: form.date, planned_amount: plannedAmount }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
    setNotice({ type: 'success', text: (description || 'Ledger item') + ' updated.' })
    return true
  }

  const updateLedgerCategoryInline = async (item, category) => {
    const response = await supabase.from('account_ledger_items').update({ category }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
  }

  const updateLedgerCashflowInline = async (item, value) => {
    const response = await supabase.from('account_ledger_items').update({ cashflow_month: value ? value + '-01' : null }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
  }

  const setLedgerItemToToday = async (item) => {
    console.debug('[Plan ledger Today] handler entered', { id: item?.id, description: item?.description, currentDate: item?.ledger_date })
    if (!item?.id) {
      console.debug('[Plan ledger Today] stopped: missing item id')
      return false
    }
    const today = formatIsoDate(new Date())
    console.debug('[Plan ledger Today] calculated today', { today })
    console.debug('[Plan ledger Today] sending Supabase update', { table: 'account_ledger_items', id: item.id, ledger_date: today })
    const response = await supabase.from('account_ledger_items').update({ ledger_date: today }).eq('id', item.id)
    console.debug('[Plan ledger Today] Supabase update returned', { error: response.error, data: response.data, status: response.status, statusText: response.statusText })
    if (response.error) {
      console.debug('[Plan ledger Today] stopped: Supabase error', response.error)
      setNotice({ type: 'error', text: response.error.message })
      return false
    }
    console.debug('[Plan ledger Today] updating local ledger state')
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? { ...entry, ledger_date: today } : entry))
    const todayMonth = formatIsoMonth(new Date())
    console.debug('[Plan ledger Today] switching Plan month', { todayMonth })
    setPlanMonth(todayMonth)
    console.debug('[Plan ledger Today] completed successfully', { id: item.id, today })
    setNotice({ type: 'success', text: (item.description || 'Ledger item') + ' moved to today.' })
    return true
  }

  const updateLedgerAmountInline = async (item, field, value) => {
    if (item.source_type === 'card_payment') { setNotice({ type: 'error', text: 'Card payment amounts are calculated from statement transactions.' }); return false }
    const amount = Number(String(value).replace(/[$,]/g, '').trim())
    if (!Number.isFinite(amount)) { setNotice({ type: 'error', text: 'Enter a valid amount.' }); return false }
    const response = await supabase.from('account_ledger_items').update({ [field]: amount }).eq('id', item.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    setBankLedger((current) => current.map((entry) => entry.id === item.id ? response.data : entry))
    return true
  }



  const saveLedgerItem = async (event) => {
    event.preventDefault()
    if (!selectedAccountId) return
    const realizedAmount = Number(String(ledgerForm.realizedAmount || 0).replace(/[$,]/g, ''))
    const plannedAmount = Number(String(ledgerForm.plannedAmount || 0).replace(/[$,]/g, ''))
    const cashflowAmountText = String(ledgerForm.cashflowAmount || '').trim()
    const cashflowAmount = cashflowAmountText === '' ? null : Number(cashflowAmountText.replace(/[$,]/g, ''))
    if (!ledgerForm.date || !Number.isFinite(realizedAmount) || !Number.isFinite(plannedAmount) || (cashflowAmount !== null && !Number.isFinite(cashflowAmount))) return setNotice({ type: 'error', text: 'Enter a date and valid ledger amounts.' })
    setLedgerBusy(true)
    const ledgerAccountId = ledgerForm.accountId || selectedAccountId
    const values = { account_id: ledgerAccountId, description: ledgerForm.description.trim(), category: ledgerForm.category || 'misc', notes: ledgerForm.notes.trim(), ledger_date: ledgerForm.date, cashflow_month: ledgerForm.cashflowMonth ? ledgerForm.cashflowMonth + '-01' : null, realized_amount: realizedAmount, planned_amount: plannedAmount, cashflow_amount: cashflowAmount, recurring: ledgerForm.recurring }
    const response = editingLedger ? await supabase.from('account_ledger_items').update(values).eq('id', editingLedger.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single() : await supabase.from('account_ledger_items').insert(values).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    setLedgerBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setBankLedger((current) => editingLedger ? current.map((item) => item.id === response.data.id ? response.data : item) : [response.data, ...current])
    setLedgerForm(defaultLedgerForm(selectedAccountId))
    setEditingLedger(null)
    setLedgerFormOpen(false)
    setNotice({ type: 'success', text: editingLedger ? 'Ledger item updated.' : 'Ledger item added.' })
  }

  const openNewLedger = () => {
    setEditingLedger(null)
    setLedgerForm(defaultLedgerForm(selectedAccountId))
    setLedgerFormOpen(true)
  }

  const editLedgerItem = (item) => {
    if (!item) return
    setEditingLedger(item)
    setLedgerFormOpen(true)
    setLedgerForm({ accountId: item.account_id, description: item.description || '', category: item.category || 'misc', notes: item.notes || '', date: item.ledger_date, cashflowMonth: item.cashflow_month ? item.cashflow_month.slice(0, 7) : '', cashflowAmount: item.cashflow_amount === null || item.cashflow_amount === undefined ? '' : String(item.cashflow_amount), realizedAmount: String(item.realized_amount), plannedAmount: String(item.planned_amount), recurring: item.recurring })
  }

  const copyLedgerItem = (item) => {
    if (!item) return
    setEditingLedger(null)
    setLedgerForm({ accountId: item.account_id, description: item.description || '', category: item.category || 'misc', notes: item.notes || '', date: item.ledger_date, cashflowMonth: item.cashflow_month ? item.cashflow_month.slice(0, 7) : '', cashflowAmount: item.cashflow_amount === null || item.cashflow_amount === undefined ? '' : String(item.cashflow_amount), realizedAmount: String(item.realized_amount || 0), plannedAmount: String(item.planned_amount || 0), recurring: Boolean(item.recurring) })
    setLedgerFormOpen(true)
  }

  const deleteLedgerItem = async (item) => {
    if (!window.confirm('Delete this ledger item? This cannot be undone.')) return
    const response = await supabase.from('account_ledger_items').delete().eq('id', item.id)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setBankLedger((current) => current.filter((entry) => entry.id !== item.id))
    if (editingLedger?.id === item.id) { setEditingLedger(null); setLedgerForm(defaultLedgerForm(selectedAccountId)) }
    setNotice({ type: 'success', text: 'Ledger item deleted.' })
  }

  const copyRecurringLedger = async () => {
    if (!selectedAccountId) return
    const currentItems = bankLedger.filter((item) => item && item.account_id === selectedAccountId && item.ledger_date && item.ledger_date.slice(0, 7) === planMonth && item.recurring)
    if (!currentItems.length) return setNotice({ type: 'error', text: 'There are no recurring items in this month to copy.' })
    const nextItems = currentItems.map((item) => ({ account_id: selectedAccountId, description: item.description, category: item.category || 'misc', notes: item.notes || '', ledger_date: nextMonthDate(item.ledger_date), cashflow_month: item.cashflow_month ? nextMonthDate(item.cashflow_month) : null, cashflow_amount: item.cashflow_amount, realized_amount: 0, planned_amount: Number(item.planned_amount) || Number(item.realized_amount) || 0, recurring: true, recurrence_id: item.recurrence_id }))
    const response = await supabase.from('account_ledger_items').upsert(nextItems, { onConflict: 'account_id,recurrence_id,ledger_date', ignoreDuplicates: true }).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at')
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setBankLedger((current) => [...current, ...(response.data || [])])
    setNotice({ type: 'success', text: 'Recurring items copied to the next month.' })
  }

  const loadActivityTransactions = async (filters = activityFilters) => {
    setActivityLoading(true)
    const hasFilters = Object.values(filters).some(Boolean)
    let query = supabase.from('card_transactions').select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').order('transaction_date', { ascending: false }).order('created_at', { ascending: false })
    if (filters.description.trim()) query = query.ilike('name', '%' + filters.description.trim() + '%')
    if (filters.notes.trim()) query = query.ilike('notes', '%' + filters.notes.trim() + '%')
    if (filters.amount !== '') {
      const amount = Number(filters.amount)
      if (Number.isFinite(amount)) query = query.eq('amount', amount)
    }
    if (filters.amountSign === 'negative') query = query.lt('amount', 0)
    if (filters.amountSign === 'positive') query = query.gt('amount', 0)
    if (filters.dateFrom) query = query.gte('transaction_date', filters.dateFrom)
    if (filters.dateTo) query = query.lte('transaction_date', filters.dateTo)
    if (filters.statementMonth) query = query.eq('statement_month', filters.statementMonth + '-01')
    if (filters.cashflowMonth) query = query.eq('cashflow_month', filters.cashflowMonth + '-01')
    if (filters.cardId) query = query.eq('card_id', filters.cardId)
    if (filters.category) query = query.eq('type', filters.category)
    if (!hasFilters) query = query.lte('transaction_date', formatIsoDate(new Date())).limit(10)
    const response = await query
    setActivityLoading(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setActivityTransactions(response.data || [])
  }

  const bulkUpdateTransactions = async (ids, changes) => {
    if (!ids.length) return
    setNotice(null)
    const response = await supabase.from('card_transactions').update(changes).in('id', ids)
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    await Promise.all([loadActivityTransactions(), loadAllTransactions(), loadBankData()])
    setNotice({ type: 'success', text: ids.length + ' transaction' + (ids.length === 1 ? '' : 's') + ' updated.' })
    return true
  }

  const bulkDeleteTransactions = async (ids) => {
    if (!ids.length) return false
    setNotice(null)
    const response = await supabase.from('card_transactions').delete().in('id', ids)
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    await Promise.all([loadActivityTransactions(), loadAllTransactions(), loadBankData()])
    setNotice({ type: 'success', text: ids.length + ' transaction' + (ids.length === 1 ? '' : 's') + ' deleted.' })
    return true
  }

  const loadCategoryLimits = async () => {
    setLimitsLoading(true)
    const response = await supabase.from('category_limits').select('category, limit_amount, is_tracked')
    setLimitsLoading(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    const defaultTracked = new Set(['grocery', 'shopping', 'food', 'misc'])
    const defaults = Object.fromEntries(TRANSACTION_TYPES.map((type) => [type.value, { tracked: defaultTracked.has(type.value), limit: null }]))
    for (const item of response.data || []) defaults[item.category] = { tracked: Boolean(item.is_tracked), limit: item.limit_amount === null ? null : Number(item.limit_amount) }
    setCategoryLimits(defaults)
  }

  const saveCategoryLimits = async () => {
    if (!session?.user?.id) return
    setLimitsBusy(true)
    setNotice(null)
    const rows = TRANSACTION_TYPES.map((type) => ({ user_id: session.user.id, category: type.value, limit_amount: categoryLimits[type.value]?.limit ?? null, is_tracked: Boolean(categoryLimits[type.value]?.tracked) }))
    const response = await supabase.from('category_limits').upsert(rows, { onConflict: 'user_id,category' })
    setLimitsBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setLimitsOpen(false)
    setNotice({ type: 'success', text: 'Spend tracking preferences updated.' })
  }

  const changeCredentials = ({ target }) => setCredentials((current) => ({ ...current, [target.name]: target.value }))

  const submitAuth = async (event) => {
    event.preventDefault()
    setBusy(true)
    setNotice(null)
    const email = credentials.email.trim()
    const response = mode === 'signup'
      ? await supabase.auth.signUp({ email, password: credentials.password, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithPassword({ email, password: credentials.password })
    setBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    if (mode === 'signup' && !response.data.session) {
      setMode('signin')
      return setNotice({ type: 'success', text: 'Account created. Check your email, then sign in.' })
    }
    setCredentials(blank)
    setNotice({ type: 'success', text: 'You are signed in.' })
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) setNotice({ type: 'error', text: error.message })
  }

  const protectedCheck = async () => {
    if (!session?.user?.id) return
    setProtectedBusy(true)
    setResult(null)
    setNotice(null)
    const profile = await supabase.from('profiles').select('id, email, created_at').eq('id', session.user.id).maybeSingle()
    if (profile.error) {
      setProtectedBusy(false)
      return setNotice({ type: 'error', text: profile.error.message })
    }
    const ping = await supabase.from('pings').insert({ message: 'Authenticated request succeeded.' }).select('id, message, created_at').single()
    setProtectedBusy(false)
    if (ping.error) return setNotice({ type: 'error', text: ping.error.message })
    setResult({ profile: profile.data, ping: ping.data })
    setNotice({ type: 'success', text: 'Authenticated query and insert succeeded. RLS allowed this user.' })
  }

  const addCard = async (event) => {
    event.preventDefault()
    const name = cardName.trim()
    const statementDay = normalizeStatementDay(cardStatementDay)
    const dueDay = normalizeStatementDay(cardDueDay)
    const defaultStatementMonth = formatIsoMonth(statementPeriods(statementDay, new Date()).currentDate)
    if (!name) return
    if (cardStatementDay !== '' && statementDay === null) return setNotice({ type: 'error', text: 'Statement date must be a day from 1 to 31, or blank.' })
    if (cardDueDay !== '' && dueDay === null) return setNotice({ type: 'error', text: 'Due date must be a day from 1 to 31, or blank.' })
    setCardBusy(true)
    setNotice(null)
    const nextOrder = cards.length ? Math.max(...cards.map((card) => card.sort_order)) + 1 : 0
    const response = await supabase.from('credit_cards').insert({ name, color: cardColor, default_category: cardDefaultCategory, statement_day: statementDay, due_day: dueDay, no_forex: cardNoForex, image_url: null, default_statement_month: defaultStatementMonth + '-01', sort_order: nextOrder }).select('id, name, card_number_last4, color, default_category, statement_day, due_day, no_forex, image_url, default_statement_month, sort_order, created_at').single()
    setCardBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setCards((current) => orderCardsByStatementDate([...current, response.data]))
    setCardName('')
    setCardColor(CARD_COLORS[0].value)
    setCardDefaultCategory('misc')
    setCardStatementDay('')
    setCardDueDay('')
    setCardNoForex(false)
    setSelectedCardImageUrl('')
    setAddCardOpen(false)
    setNotice({ type: 'success', text: 'Credit card added.' })
  }

  const assignmentsForCard = (cardId) => cardCashbackAssignments.filter((assignment) => assignment.card_id === cardId)

  const openCashbackInfo = (card) => setCashbackInfoCard(card)
  const openCashbackConfig = (card) => { setPreferencesOpen(false); setCashbackConfigCard(card) }

  const saveCardCashbackAssignments = async (card, rows) => {
    const validRows = rows.filter((row) => row.cashbackCategoryId).map((row) => ({ card_id: card.id, cashback_category_id: row.cashbackCategoryId, starts_on: row.startsOn || null, ends_on: row.endsOn || null, max_cashback: row.maxCashback === '' || row.maxCashback === null || row.maxCashback === undefined ? null : Number(row.maxCashback) }))
    if (validRows.some((row) => row.starts_on && row.ends_on && row.ends_on < row.starts_on || row.max_cashback !== null && (!Number.isFinite(row.max_cashback) || row.max_cashback < 0))) return setNotice({ type: 'error', text: 'Check cashback dates and maximum values.' })
    setNotice(null)
    const deleted = await supabase.from('card_cashback_assignments').delete().eq('card_id', card.id)
    if (deleted.error) return setNotice({ type: 'error', text: deleted.error.message })
    if (validRows.length) {
      const response = await supabase.from('card_cashback_assignments').insert(validRows)
      if (response.error) return setNotice({ type: 'error', text: response.error.message })
    }
    await loadCashbackData()
    setCashbackConfigCard(null)
    setNotice({ type: 'success', text: 'Cashback assignments updated.' })
  }

  const createCashbackCategory = async ({ name, emoji, percentage }) => {
    const normalizedName = String(name || '').trim()
    const normalizedEmoji = String(emoji || '').trim()
    const normalizedPercentage = Number(percentage)
    if (!normalizedName || !normalizedEmoji || !Number.isFinite(normalizedPercentage) || normalizedPercentage < 0 || normalizedPercentage > 100) {
      setNotice({ type: 'error', text: 'Enter a name, emoji, and a percentage from 0 to 100.' })
      return false
    }
    const user = (await supabase.auth.getUser()).data.user
    const response = await supabase.from('cashback_categories').insert({ user_id: user.id, name: normalizedName, emoji: normalizedEmoji, percentage: normalizedPercentage }).select('id, name, emoji, percentage').single()
    if (response.error) { setNotice({ type: 'error', text: response.error.message }); return false }
    await loadCashbackData()
    setNotice({ type: 'success', text: 'Cashback category created.' })
    return response.data
  }

  const openCard = (card) => {
    setSelectedCardId(card.id)
    setSelectedCardColor(card.color || CARD_COLORS[0].value)
    setSelectedCardDefaultCategory(card.default_category || 'misc')
    setSelectedCardStatementDay(card.statement_day ? String(card.statement_day) : '')
    setSelectedCardDueDay(card.due_day ? String(card.due_day) : '')
    setSelectedCardNoForex(Boolean(card.no_forex))
    setSelectedCardImageUrl(card.image_url || '')
    setSelectedCardName(card.name || '')
    setSelectedCardNumberLast4(card.card_number_last4 || '')
    const defaultStatementMonth = preferredStatementMonthForCard(card)
    setSelectedCardDefaultStatementMonth(defaultStatementMonth)
    setStatementMonthFilter(defaultStatementMonth)
    setTransactionForm(defaultTransaction(card.default_category || 'misc', defaultStatementMonth))
    setNotice(null)
  }

  const openQuickAdd = (card) => {
    const defaultStatementMonth = preferredStatementMonthForCard(card)
    setQuickAddCard(card)
    setQuickAddForm({ ...defaultTransaction(card.default_category || 'misc', defaultStatementMonth, defaultStatementMonth), date: formatIsoDate(new Date()) })
    setNotice(null)
  }

  const changeQuickAdd = ({ target }) => setQuickAddForm((current) => target.type === 'checkbox' ? ({ ...current, [target.name]: target.checked }) : target.name === 'date' ? ({ ...current, date: target.value, cashflowMonth: target.value ? target.value.slice(0, 7) : current.cashflowMonth }) : ({ ...current, [target.name]: target.value }))

  const saveQuickAdd = async (event) => {
    event.preventDefault()
    if (!quickAddCard) return
    const name = String(quickAddForm.name || '').trim()
    const date = quickAddForm.date || formatIsoDate(new Date())
    const statementMonth = quickAddForm.statementMonth || preferredStatementMonthForCard(quickAddCard)
    const amount = Number(String(quickAddForm.amount ?? '').replace(/[$,]/g, '').trim())
    if (!name || !date || !statementMonth || !Number.isFinite(amount)) return setNotice({ type: 'error', text: 'Enter a name, date, statement month, and a valid dollar value.' })
    const cardTransactions = allTransactions.filter((transaction) => transaction.card_id === quickAddCard.id)
    const cashbackAmount = cashbackAmountForTransaction(quickAddForm.amount, date, quickAddForm.cashbackCategoryId, cardCashbackAssignments, cashbackCategories, cardTransactions, '', quickAddCard.id)
    const cashbackCategoryId = cashbackAmount > 0 ? quickAddForm.cashbackCategoryId : null
    setQuickAddBusy(true)
    setNotice(null)
    const response = await supabase.from('card_transactions').insert({ card_id: quickAddCard.id, type: quickAddForm.type, name, notes: quickAddForm.notes.trim(), recurring: quickAddForm.recurring, transaction_date: date, amount, statement_month: statementMonth + '-01', cashflow_month: quickAddForm.cashflowMonth ? quickAddForm.cashflowMonth + '-01' : null, cashback_category_id: cashbackCategoryId, cashback_amount: cashbackAmount }).select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').single()
    setQuickAddBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setAllTransactions((current) => [response.data, ...current])
    await loadBankData()
    setQuickAddCard(null)
    setNotice({ type: 'success', text: 'Transaction added to ' + quickAddCard.name + '.' })
  }


  const closeCard = () => {
    setSelectedCardId(null)
    setPreferencesOpen(false)
    setTransactions([])
  }

  const saveCardColor = async () => {
    if (!selectedCard || !selectedCardName.trim()) return setNotice({ type: 'error', text: 'Enter a card name.' })
    const statementDay = normalizeStatementDay(selectedCardStatementDay)
    const dueDay = normalizeStatementDay(selectedCardDueDay)
    const cardNumberLast4 = selectedCardNumberLast4.trim()
    if (cardNumberLast4 && !/^\d{4}$/.test(cardNumberLast4)) return setNotice({ type: 'error', text: 'Card number must contain exactly the last 4 digits.' })
    if (selectedCardStatementDay !== '' && statementDay === null) return setNotice({ type: 'error', text: 'Statement date must be a day from 1 to 31, or blank.' })
    if (selectedCardDueDay !== '' && dueDay === null) return setNotice({ type: 'error', text: 'Due date must be a day from 1 to 31, or blank.' })
    setColorBusy(true)
    setNotice(null)
    const response = await supabase.from('credit_cards').update({ name: selectedCardName.trim(), card_number_last4: cardNumberLast4 || null, color: selectedCardColor, default_category: selectedCardDefaultCategory, statement_day: statementDay, due_day: dueDay, no_forex: selectedCardNoForex, image_url: selectedCardImageUrl.trim() || null }).eq('id', selectedCard.id)
    setColorBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setCards((current) => orderCardsByStatementDate(current.map((card) => card.id === selectedCard.id ? { ...card, name: selectedCardName.trim(), card_number_last4: cardNumberLast4 || null, color: selectedCardColor, default_category: selectedCardDefaultCategory, statement_day: statementDay, due_day: dueDay, no_forex: selectedCardNoForex, image_url: selectedCardImageUrl.trim() || null } : card)))
    setPreferencesOpen(false)
    setNotice({ type: 'success', text: 'Card preferences updated.' })
  }

  const saveDefaultStatementMonth = async () => {
    if (!selectedCard || !selectedCardDefaultStatementMonth) return
    setDefaultMonthBusy(true)
    setNotice(null)
    const response = await supabase.from('credit_cards').update({ default_statement_month: selectedCardDefaultStatementMonth + '-01' }).eq('id', selectedCard.id)
    setDefaultMonthBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setCards((current) => current.map((card) => card.id === selectedCard.id ? { ...card, default_statement_month: selectedCardDefaultStatementMonth + '-01' } : card))
    setTransactionForm((current) => ({ ...current, statementMonth: selectedCardDefaultStatementMonth }))
    setStatementMonthFilter(selectedCardDefaultStatementMonth)
    setNotice({ type: 'success', text: 'Default statement month updated.' })
  }

  const deleteCard = async (card) => {
    if (!window.confirm('Delete ' + card.name + '? Its transactions will also be deleted.')) return
    setCardActionId(card.id)
    setNotice(null)
    const response = await supabase.from('credit_cards').delete().eq('id', card.id)
    setCardActionId(null)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    if (selectedCardId === card.id) closeCard()
    setCards((current) => current.filter((item) => item.id !== card.id))
    setAllTransactions((current) => current.filter((item) => item.card_id !== card.id))
    setNotice({ type: 'success', text: 'Credit card deleted.' })
  }

  useEffect(() => {
    const handleCardDeleteRequest = (event) => { if (event.detail?.id) deleteCard(event.detail) }
    window.addEventListener('budget-nerd-delete-card', handleCardDeleteRequest)
    return () => window.removeEventListener('budget-nerd-delete-card', handleCardDeleteRequest)
  }, [deleteCard])

  const moveCard = async (cardId, direction) => {
    const currentIndex = cards.findIndex((card) => card.id === cardId)
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= cards.length) return
    const reordered = [...cards]
    const currentCard = reordered[currentIndex]
    reordered[currentIndex] = reordered[targetIndex]
    reordered[targetIndex] = currentCard
    setCardActionId(cardId)
    setNotice(null)
    const updates = await Promise.all(reordered.map((card, index) => supabase.from('credit_cards').update({ sort_order: index }).eq('id', card.id)))
    setCardActionId(null)
    const failed = updates.find((response) => response.error)
    if (failed) {
      setNotice({ type: 'error', text: failed.error.message })
      await loadCards()
      return
    }
    setCards(reordered.map((card, index) => ({ ...card, sort_order: index })))
  }

  const changeTransaction = ({ target }) => setTransactionForm((current) => target.type === 'checkbox' ? ({ ...current, [target.name]: target.checked }) : target.name === 'date' ? ({ ...current, date: target.value, cashflowMonth: target.value ? target.value.slice(0, 7) : current.cashflowMonth }) : ({ ...current, [target.name]: target.value }))

  const addTransaction = async (event) => {
    event.preventDefault()
    if (!selectedCard) return
    const name = String(transactionForm.name || '').trim()
    const date = transactionForm.date || formatIsoDate(new Date())
    const statementMonth = transactionForm.statementMonth || preferredStatementMonthForCard(selectedCard)
    const amount = Number(String(transactionForm.amount ?? '').replace(/[$,]/g, '').trim())
    if (!name || !date || !statementMonth || !Number.isFinite(amount)) {
      return setNotice({ type: 'error', text: 'Enter a name, date, statement month, and a valid dollar value.' })
    }
    const cashbackAmount = cashbackAmountForTransaction(transactionForm.amount, date, transactionForm.cashbackCategoryId, cardCashbackAssignments, cashbackCategories, transactions, '', selectedCard.id)
    const cashbackCategoryId = cashbackAmount > 0 ? transactionForm.cashbackCategoryId : null
    setTransactionBusy(true)
    setNotice(null)
    const response = await supabase.from('card_transactions').insert({
      card_id: selectedCard.id,
      type: transactionForm.type,
      name,
      notes: transactionForm.notes.trim(),
      recurring: transactionForm.recurring,
      transaction_date: date,
      amount,
      statement_month: statementMonth + '-01',
      cashflow_month: transactionForm.cashflowMonth ? transactionForm.cashflowMonth + '-01' : null,
      cashback_category_id: cashbackCategoryId,
      cashback_amount: cashbackAmount,
    }).select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').single()
    setTransactionBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setTransactions((current) => [response.data, ...current])
    setAllTransactions((current) => [response.data, ...current])
    await loadBankData()
    setTransactionForm(defaultTransaction(selectedCard.default_category || 'misc', preferredStatementMonthForCard(selectedCard)))
    setNotice({ type: 'success', text: 'Transaction added to ' + selectedCard.name + '.' })
  }

  const openEditTransaction = (transaction) => {
    setEditingTransaction(transaction)
    setEditTransactionForm({ type: transaction.type, name: transaction.name, notes: transaction.notes || '', recurring: Boolean(transaction.recurring), date: transaction.transaction_date, amount: String(transaction.amount), statementMonth: transaction.statement_month.slice(0, 7), cashflowMonth: transaction.cashflow_month ? transaction.cashflow_month.slice(0, 7) : '', cashbackCategoryId: transaction.cashback_category_id || '' })
    setNotice(null)
  }

  const changeEditTransaction = ({ target }) => setEditTransactionForm((current) => target.type === 'checkbox' ? ({ ...current, [target.name]: target.checked }) : target.name === 'date' ? ({ ...current, date: target.value, cashflowMonth: target.value ? target.value.slice(0, 7) : current.cashflowMonth }) : ({ ...current, [target.name]: target.value }))

  const saveTransaction = async (event) => {
    event.preventDefault()
    if (!editingTransaction) return
    const name = String(editTransactionForm.name || '').trim()
    const date = editTransactionForm.date || formatIsoDate(new Date())
    const statementMonth = editTransactionForm.statementMonth || preferredStatementMonthForCard(cards.find((card) => card.id === editingTransaction.card_id))
    const amount = Number(String(editTransactionForm.amount ?? '').replace(/[$,]/g, '').trim())
    if (!name || !date || !statementMonth || !Number.isFinite(amount)) return setNotice({ type: 'error', text: 'Enter a name, date, statement month, and a valid dollar value.' })
    const cashbackAmount = cashbackAmountForTransaction(editTransactionForm.amount, date, editTransactionForm.cashbackCategoryId, cardCashbackAssignments, cashbackCategories, allTransactions, editingTransaction.id, editingTransaction.card_id)
    const cashbackCategoryId = cashbackAmount > 0 ? editTransactionForm.cashbackCategoryId : null
    setEditBusy(true)
    setNotice(null)
    const response = await supabase.from('card_transactions').update({ type: editTransactionForm.type, name, notes: editTransactionForm.notes.trim(), recurring: editTransactionForm.recurring, transaction_date: date, amount, statement_month: statementMonth + '-01', cashflow_month: editTransactionForm.cashflowMonth ? editTransactionForm.cashflowMonth + '-01' : null, cashback_category_id: cashbackCategoryId, cashback_amount: cashbackAmount }).eq('id', editingTransaction.id).select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at').single()
    setEditBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setAllTransactions((current) => current.map((item) => item.id === response.data.id ? response.data : item))
    setTransactions((current) => current.map((item) => item.id === response.data.id ? response.data : item))
    await loadBankData()
    setEditingTransaction(null)
    await loadActivityTransactions()
    setNotice({ type: 'success', text: 'Transaction updated.' })
  }

  const deleteTransaction = async (transaction) => {
    if (!window.confirm('Delete ' + transaction.name + '? This cannot be undone.')) return
    const response = await supabase.from('card_transactions').delete().eq('id', transaction.id)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setAllTransactions((current) => current.filter((item) => item.id !== transaction.id))
    setTransactions((current) => current.filter((item) => item.id !== transaction.id))
    await loadBankData()
    if (editingTransaction?.id === transaction.id) setEditingTransaction(null)
    await loadActivityTransactions()
    setNotice({ type: 'success', text: 'Transaction deleted.' })
  }

  const planCardPayment = async ({ cardId, cardName, statementMonth, statementDay, accountId, amount }) => {
    if (!accountId) return setNotice({ type: 'error', text: 'Choose a bank account for this planned card payment.' })
    setPaymentBusy(true)
    setNotice(null)
    const existing = bankLedger.find((item) => item.source_type === 'card_payment' && item.card_id === cardId && item.statement_month?.slice(0, 7) === statementMonth)
    const values = { account_id: accountId, description: cardName + ' payment - ' + formatMonth(statementMonth + '-01'), ledger_date: statementPaymentDate(statementMonth, statementDay), realized_amount: 0, planned_amount: -Number(amount || 0), recurring: false, source_type: 'card_payment', card_id: cardId, statement_month: statementMonth + '-01' }
    const response = existing ? await supabase.from('account_ledger_items').update(values).eq('id', existing.id).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single() : await supabase.from('account_ledger_items').insert(values).select('id, account_id, description, category, notes, ledger_date, cashflow_month, cashflow_amount, realized_amount, planned_amount, recurring, source_type, card_id, statement_month, recurrence_id, created_at').single()
    setPaymentBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setBankLedger((current) => existing ? current.map((item) => item.id === response.data.id ? response.data : item) : [response.data, ...current])
    setNotice({ type: 'success', text: 'Planned card payment saved.' })
  }

  const copyRecurringTransactions = async ({ cardId, statementMonth }) => {
    const currentItems = transactions.filter((item) => item.card_id === cardId && item.statement_month?.slice(0, 7) === statementMonth && item.recurring)
    if (!currentItems.length) return setNotice({ type: 'error', text: 'There are no recurring transactions in this statement month to copy.' })
    setRecurringCopyBusy(true)
    setNotice(null)
    const nextStatementMonth = nextMonthDate(statementMonth + '-01').slice(0, 7)
    const rows = currentItems.map((item) => { const nextDate = nextMonthDate(item.transaction_date); const cashbackAmount = cashbackAmountForTransaction(item.amount, nextDate, item.cashback_category_id, cardCashbackAssignments, cashbackCategories, allTransactions, '', cardId); return { card_id: cardId, type: item.type, name: item.name, notes: item.notes || '', recurring: true, recurrence_id: item.recurrence_id, transaction_date: nextDate, amount: Number(item.amount), statement_month: nextStatementMonth + '-01', cashflow_month: nextStatementMonth + '-01', cashback_category_id: cashbackAmount > 0 ? item.cashback_category_id : null, cashback_amount: cashbackAmount } })
    const response = await supabase.from('card_transactions').upsert(rows, { onConflict: 'card_id,recurrence_id,statement_month', ignoreDuplicates: true }).select('id, card_id, type, name, transaction_date, amount, statement_month, cashflow_month, cashback_category_id, cashback_amount, notes, recurring, recurrence_id, created_at')
    setRecurringCopyBusy(false)
    if (response.error) return setNotice({ type: 'error', text: response.error.message })
    setTransactions((current) => [...current, ...(response.data || [])])
    setAllTransactions((current) => [...current, ...(response.data || [])])
    setNotice({ type: 'success', text: 'Recurring transactions copied to the next statement month.' })
  }

  const selectedAccount = bankAccounts.find((account) => account.id === selectedAccountId) || null

  const navigateTo = (view) => {
    setActiveView(view)
    if (view === 'transactions') loadActivityTransactions()
  }

  if (loading) return <main className="page-shell"><p className="loading">Loading...</p></main>

  if (!session) return <main className="page-shell"><section className="card auth-card">
    <div className="brand-mark">BN</div><p className="eyebrow">Budget Nerd</p><h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1><p className="muted">A React and Supabase starter with secure email authentication.</p>
    <Form className="auth-form" onSubmit={submitAuth}><label htmlFor="email">Email</label><Form.Control id="email" name="email" type="email" autoComplete="email" value={credentials.email} onChange={changeCredentials} placeholder="you@example.com" required /><label htmlFor="password">Password</label><Form.Control id="password" name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={credentials.password} onChange={changeCredentials} placeholder="At least 6 characters" minLength={6} required /><Button type="submit" className="primary-button" disabled={busy}>{busy ? 'Working...' : mode === 'signup' ? 'Sign up' : 'Sign in'}</Button></Form>
    <Button className="link-button" type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setNotice(null) }}>{mode === 'signup' ? 'Already have an account? Sign in' : 'Need an account? Sign up'}</Button>{notice && <Notice notice={notice} />}
  </section></main>

  return <main className="app-shell"><Sidebar activeView={activeView} setActiveView={navigateTo} cardsCount={cards.length} email={session.user.email} signOut={signOut} /><section className={activeView === 'plan' ? 'content-shell plan-content-shell' : 'content-shell'}>
    {activeView === 'cards' ? <CardsView cards={cards} allTransactions={allTransactions} bankLedger={bankLedger} cashbackAssignments={cardCashbackAssignments} cardsLoading={cardsLoading} openCard={openCard} openQuickAdd={openQuickAdd} openCashbackInfo={openCashbackInfo} openAddCard={() => setAddCardOpen(true)} /> : activeView === 'transactions' ? <TransactionsView transactions={activityTransactions} cards={cards} loading={activityLoading} filters={activityFilters} setFilters={setActivityFilters} onSearch={(filters) => loadActivityTransactions(filters)} openEditTransaction={openEditTransaction} deleteTransaction={deleteTransaction} bulkUpdateTransactions={bulkUpdateTransactions} bulkDeleteTransactions={bulkDeleteTransactions} /> : activeView === 'spend' ? <SpendView transactions={allTransactions} ledger={bankLedger} limits={categoryLimits} month={spendMonth} setMonth={setSpendMonth} loading={allTransactionsLoading || limitsLoading} openLimits={() => setLimitsOpen(true)} /> : activeView === 'todo' ? <ToDoView ledger={bankLedger} accounts={bankAccounts} transactions={allTransactions} cards={cards} month={todoMonth} setMonth={setTodoMonth} loading={bankLoading} realizeLedgerItem={realizeLedgerItem} updateTodoLedgerItem={updateTodoLedgerItem} /> : activeView === 'cashback' ? <CashbackView assignments={cardCashbackAssignments} cards={cards} transactions={allTransactions} /> : activeView === 'cashflow' ? <CashflowView month={cashflowMonth} setMonth={setCashflowMonth} transactions={allTransactions} ledger={bankLedger} accounts={bankAccounts} cards={cards} openEditTransaction={openEditTransaction} refreshTransactions={loadAllTransactions} transactionsLoading={allTransactionsLoading} /> : activeView === 'settings' ? <SettingsView refreshCategories={loadTransactionCategories} cashbackCategories={cashbackCategories} refreshCashback={loadCashbackData} /> : activeView === 'plan' ? <PlanView accounts={bankAccounts} selectedAccount={selectedAccount} loading={bankLoading} openAddAccount={() => { setEditingAccount(null); setAddAccountOpen(true) }} openAccount={openBankAccount} closeAccount={() => { setSelectedAccountId(null); setEditingLedger(null) }} openTransfer={() => openTransfer(selectedAccount)} openNewLedger={() => { setEditingLedger(null); setLedgerForm(defaultLedgerForm(selectedAccount.id)); setLedgerFormOpen(true) }} openEditAccount={() => { setAccountForm({ name: selectedAccount.name, accountNumber: selectedAccount.account_number, routingNumber: selectedAccount.routing_number, startingBalance: String(selectedAccount.starting_balance), minimumBalance: String(selectedAccount.minimum_balance || 0), currency: selectedAccount.currency || 'USD', makeCurrent: String(accountBalances(selectedAccount, bankLedger).current.toFixed(2)) }); setEditingAccount(selectedAccount); setAddAccountOpen(true) }} ledgerMonth={planMonth} setLedgerMonth={setPlanMonth} changeLedgerForm={changeLedgerForm} ledgerForm={ledgerForm} swapLedgerAmounts={swapLedgerAmounts} updateLedgerAmountInline={updateLedgerAmountInline} swapLedgerItemAmounts={swapLedgerItemAmounts} updateLedgerCategoryInline={updateLedgerCategoryInline} updateLedgerCashflowInline={updateLedgerCashflowInline} saveLedgerItem={saveLedgerItem} ledgerBusy={ledgerBusy} editingLedger={editingLedger} editLedgerItem={editLedgerItem} deleteLedgerItem={deleteLedgerItem} copyLedgerItem={copyLedgerItem} copyRecurringLedger={copyRecurringLedger} setLedgerItemToToday={setLedgerItemToToday} cancelLedgerEdit={() => { setEditingLedger(null); setLedgerForm(defaultLedgerForm()) }} ledger={bankLedger} /> : <CardsView cards={cards} allTransactions={allTransactions} bankLedger={bankLedger} cardsLoading={cardsLoading} openCard={openCard} openAddCard={() => setAddCardOpen(true)} />}
    {notice && <Notice notice={notice} />}
  </section>{quickAddCard && <QuickAddTransactionModal card={quickAddCard} form={quickAddForm} changeForm={changeQuickAdd} save={saveQuickAdd} busy={quickAddBusy} close={() => setQuickAddCard(null)} suggestions={[...new Set(allTransactions.filter((transaction) => transaction.type === quickAddForm.type && transaction.card_id === quickAddCard.id).map((transaction) => transaction.name))]} cashbackCategories={cashbackCategories} cashbackAssignments={cardCashbackAssignments.filter((assignment) => assignment.card_id === quickAddCard.id)} transactions={allTransactions.filter((transaction) => transaction.card_id === quickAddCard.id)} />}{selectedCard && <CardDetailModal card={selectedCard} statementSummary={statementSummary(selectedCard, allTransactions, bankLedger)} bankAccounts={bankAccounts} bankLedger={bankLedger} cashbackCategories={cashbackCategories} cashbackAssignments={cardCashbackAssignments.filter((assignment) => assignment.card_id === selectedCard.id)} openCashbackInfo={openCashbackInfo} planCardPayment={planCardPayment} paymentBusy={paymentBusy} copyRecurringTransactions={copyRecurringTransactions} recurringCopyBusy={recurringCopyBusy} selectedCardDefaultStatementMonth={selectedCardDefaultStatementMonth} setSelectedCardDefaultStatementMonth={setSelectedCardDefaultStatementMonth} saveDefaultStatementMonth={saveDefaultStatementMonth} defaultMonthBusy={defaultMonthBusy} statementMonthFilter={statementMonthFilter} setStatementMonthFilter={setStatementMonthFilter} openPreferences={() => setPreferencesOpen(true)} openCashbackConfig={() => openCashbackConfig(selectedCard)} closeCard={closeCard} transactions={transactions} transactionsLoading={transactionsLoading} transactionForm={transactionForm} changeTransaction={changeTransaction} addTransaction={addTransaction} transactionBusy={transactionBusy} refreshTransactions={() => selectedCardId && loadTransactions(selectedCardId)} transactionSuggestions={transactionSuggestions} openEditTransaction={openEditTransaction} deleteTransaction={deleteTransaction} />}{selectedCard && preferencesOpen && <CardPreferencesModal card={selectedCard} selectedCardColor={selectedCardColor} setSelectedCardColor={setSelectedCardColor} selectedCardDueDay={selectedCardDueDay} setSelectedCardDueDay={setSelectedCardDueDay} selectedCardNoForex={selectedCardNoForex} setSelectedCardNoForex={setSelectedCardNoForex} selectedCardImageUrl={selectedCardImageUrl} setSelectedCardImageUrl={setSelectedCardImageUrl} selectedCardName={selectedCardName} setSelectedCardName={setSelectedCardName} selectedCardNumberLast4={selectedCardNumberLast4} setSelectedCardNumberLast4={setSelectedCardNumberLast4} selectedCardDefaultCategory={selectedCardDefaultCategory} setSelectedCardDefaultCategory={setSelectedCardDefaultCategory} selectedCardStatementDay={selectedCardStatementDay} setSelectedCardStatementDay={setSelectedCardStatementDay} saveCardColor={saveCardColor} colorBusy={colorBusy} openCashbackConfig={() => openCashbackConfig(selectedCard)} close={() => setPreferencesOpen(false)} />}{cashbackConfigCard && <CardCashbackConfigModal card={cashbackConfigCard} categories={cashbackCategories} assignments={assignmentsForCard(cashbackConfigCard.id)} save={saveCardCashbackAssignments} createCategory={createCashbackCategory} close={() => setCashbackConfigCard(null)} />}{cashbackInfoCard && <CardCashbackInfoModal card={cashbackInfoCard} assignments={assignmentsForCard(cashbackInfoCard.id)} transactions={allTransactions} close={() => setCashbackInfoCard(null)} />}{addCardOpen && <AddCardModal cardName={cardName} setCardName={setCardName} cardColor={cardColor} setCardColor={setCardColor} cardDefaultCategory={cardDefaultCategory} setCardDefaultCategory={setCardDefaultCategory} cardNoForex={cardNoForex} setCardNoForex={setCardNoForex} cardDueDay={cardDueDay} setCardDueDay={setCardDueDay} cardStatementDay={cardStatementDay} setCardStatementDay={setCardStatementDay} cardBusy={cardBusy} addCard={addCard} close={() => setAddCardOpen(false)} />}{ledgerFormOpen && selectedAccount && <LedgerItemModal accounts={bankAccounts} account={selectedAccount} form={ledgerForm} changeForm={changeLedgerForm} save={saveLedgerItem} busy={ledgerBusy} editing={editingLedger} cancel={() => { setLedgerFormOpen(false); setEditingLedger(null) }} swapAmounts={swapLedgerAmounts} />}
{transferOpen && <TransferModal accounts={bankAccounts} form={transferForm} setForm={setTransferForm} save={saveTransfer} busy={transferBusy} close={() => setTransferOpen(false)} />}{addAccountOpen && <AddBankAccountModal form={accountForm} setForm={setAccountForm} editingAccount={editingAccount} save={saveBankAccount} busy={accountBusy} close={() => { setEditingAccount(null); setAddAccountOpen(false) }} />}{limitsOpen && <SpendTrackingPrefsModal categories={TRANSACTION_TYPES} limits={categoryLimits} setLimits={setCategoryLimits} save={saveCategoryLimits} busy={limitsBusy} close={() => setLimitsOpen(false)} />}{editingTransaction && <TransactionEditModal transaction={editingTransaction} form={editTransactionForm} suggestions={editTransactionSuggestions} cashbackCategories={cashbackCategories} cashbackAssignments={cardCashbackAssignments} transactions={allTransactions} changeForm={changeEditTransaction} save={saveTransaction} remove={deleteTransaction} busy={editBusy} close={() => setEditingTransaction(null)} />}</main>
}

function Sidebar({ activeView, setActiveView, cardsCount, email, signOut }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const secondaryViews = ['transactions', 'spend', 'cashback', 'settings']
  const moreActive = secondaryViews.includes(activeView)
  const navigate = (view) => { setMoreOpen(false); setActiveView(view) }
  return <aside className="sidebar"><div className="sidebar-brand"><div className="brand-mark">BN</div><span>Budget Nerd</span></div><Nav className="side-nav" aria-label="Main navigation"><Nav.Link as="button" type="button" className={activeView === 'cards' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('cards')}><span>💳</span>Cards</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'transactions' ? 'nav-item nav-secondary-item active' : 'nav-item nav-secondary-item'} onClick={() => navigate('transactions')}><span>🧾</span>Transactions</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'spend' ? 'nav-item nav-secondary-item active' : 'nav-item nav-secondary-item'} onClick={() => navigate('spend')}><span>📊</span>Spend</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'plan' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('plan')}><span>🏦</span>Plan</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'todo' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('todo')}><span>✅</span>ToDo</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'cashback' ? 'nav-item nav-secondary-item active' : 'nav-item nav-secondary-item'} onClick={() => navigate('cashback')}><span>💸</span>Cashback</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'cashflow' ? 'nav-item active' : 'nav-item'} onClick={() => navigate('cashflow')}><span>💰</span>Cashflow</Nav.Link><Nav.Link as="button" type="button" className={activeView === 'settings' ? 'nav-item nav-secondary-item active' : 'nav-item nav-secondary-item'} onClick={() => navigate('settings')}><span>⚙️</span>Settings</Nav.Link><Nav.Link as="button" type="button" className={moreActive ? 'nav-item nav-more-item active' : 'nav-item nav-more-item'} onClick={() => setMoreOpen((current) => !current)} aria-expanded={moreOpen}><span>☰</span>More</Nav.Link></Nav><div className={moreOpen ? 'mobile-more-menu open' : 'mobile-more-menu'} aria-label="More navigation">{secondaryViews.map((view) => <Button type="button" key={view} className={activeView === view ? 'mobile-more-link active' : 'mobile-more-link'} onClick={() => navigate(view)}>{view === 'transactions' ? '↔ Transactions' : view === 'spend' ? '◔ Spend' : view === 'cashback' ? '💸 Cashback' : '⚙ Settings'}</Button>)}</div><div className="sidebar-footer"><p className="sidebar-email" title={email}>{email}</p><Button className="nav-signout" onClick={signOut}>Sign out</Button></div></aside>
}

function accountBalances(account, ledger) {
  const safeLedger = (ledger || []).filter(Boolean)
  const current = Number(account.starting_balance || 0) + safeLedger.reduce((sum, item) => sum + Number(item.realized_amount || 0), 0)
  return { current, predicted: current + safeLedger.reduce((sum, item) => sum + Number(item.planned_amount || 0), 0) }
}

function predictedEndOfMonthBalance(account, ledger, month) { const start = parseMonth(month); const end = new Date(start.getFullYear(), start.getMonth() + 1, 0); const endKey = formatIsoDate(end); return Number(account.starting_balance || 0) + (ledger || []).filter((item) => item.ledger_date && item.ledger_date <= endKey).reduce((sum, item) => sum + Number(item.realized_amount || 0) + Number(item.planned_amount || 0), 0) }

function maskAccountNumber(value) { const text = String(value || ''); return text.length > 4 ? '•••• ' + text.slice(-4) : text }
function statementPaymentDate(statementMonth, statementDay) {
  const month = parseMonth(statementMonth)
  const day = statementDay ? Number(statementDay) : 1
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const statementDate = new Date(month.getFullYear(), month.getMonth(), Math.min(day, lastDay))
  statementDate.setDate(statementDate.getDate() + 1)
  return formatIsoDate(statementDate)
}

function nextMonthDate(value) { const date = parseDate(value); const day = date.getDate(); const next = new Date(date.getFullYear(), date.getMonth() + 1, 1); const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(); return formatIsoDate(new Date(next.getFullYear(), next.getMonth(), Math.min(day, lastDay))) }

function ToDoView({ ledger, accounts, transactions = [], cards = [], month, setMonth, loading, realizeLedgerItem, updateTodoLedgerItem }) {
  const [realizingId, setRealizingId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editingForm, setEditingForm] = useState(null)
  const [savingId, setSavingId] = useState(null)
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]))
  const accountMap = new Map(accounts.map((account) => [account.id, account]))
  const cardNames = new Map(cards.map((card) => [card.id, card.name]))
  const today = formatIsoDate(new Date())
  const plannedItems = ledger.filter((item) => item && item.planned_amount !== null && Number(item.planned_amount || 0) !== 0 && item.ledger_date?.slice(0, 7) === month).sort((left, right) => left.ledger_date.localeCompare(right.ledger_date) || String(left.created_at).localeCompare(String(right.created_at)))
  const futureTransactions = transactions.filter((transaction) => transaction?.transaction_date > today && transaction.transaction_date?.slice(0, 7) === month).map((transaction) => ({ ...transaction, todoKind: 'transaction', todoDate: transaction.transaction_date }))
  const todoItems = [...plannedItems.map((item) => ({ ...item, todoKind: 'ledger', todoDate: item.ledger_date })), ...futureTransactions].sort((left, right) => left.todoDate.localeCompare(right.todoDate) || String(left.created_at).localeCompare(String(right.created_at)))
  const realize = async (item) => {
    setRealizingId(item.id)
    try { await realizeLedgerItem(item) } finally { setRealizingId(null) }
  }
  const beginEdit = (item) => {
    setEditingId(item.id)
    setEditingForm({ accountId: item.account_id, name: item.description || '', category: item.category || 'misc', date: item.ledger_date, amount: String(item.planned_amount ?? '') })
  }
  const cancelEdit = () => { setEditingId(null); setEditingForm(null) }
  const changeEdit = ({ target }) => setEditingForm((current) => ({ ...current, [target.name]: target.value }))
  const saveEdit = async (item) => {
    setSavingId(item.id)
    try {
      const saved = await updateTodoLedgerItem(item, editingForm)
      if (saved) cancelEdit()
    } finally { setSavingId(null) }
  }
  const shiftTodoMonth = (offset) => { const date = parseMonth(month); date.setMonth(date.getMonth() + offset); setMonth(formatIsoMonth(date)) }
  const goToToday = () => setMonth(formatIsoMonth(new Date()))
  const monthName = parseMonth(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  return <div className="view-stack todo-view"><div className="page-heading"><div><p className="eyebrow">Planned activity</p><h1>ToDo</h1><p className="muted">Review planned ledger items across all bank accounts and realize them as they happen.</p></div><div className="plan-month-picker todo-month-picker"><Button type="button" variant="outline-secondary" onClick={goToToday}>Today</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftTodoMonth(-1)}>‹</Button><DatePicker selected={parseMonth(month)} onChange={(date) => { if (date) setMonth(formatIsoMonth(date)) }} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly aria-label="ToDo month" className="month-picker-control" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftTodoMonth(1)}>›</Button></div></div><section className="content-card todo-summary"><div><strong>{monthName}</strong><span>{plannedItems.length} planned item{plannedItems.length === 1 ? '' : 's'}{futureTransactions.length ? ' · ' + futureTransactions.length + ' future transaction' + (futureTransactions.length === 1 ? '' : 's') : ''}</span></div>{plannedItems.length > 0 && <div className="todo-currency-summary">{[...new Set(plannedItems.map((item) => accountMap.get(item.account_id)?.currency || 'USD'))].map((currency) => <span key={currency}>{currency}</span>)}</div>}</section>{loading ? <p className="loading">Loading planned items...</p> : todoItems.length === 0 ? <section className="empty-state compact"><div className="empty-icon">✓</div><h2>Nothing planned</h2><p className="muted">There are no planned ledger items for {monthName}.</p></section> : <section className="content-card todo-list-card"><div className="todo-list">{todoItems.map((item) => { if (item.todoKind === 'transaction') { const category = transactionType(item.type || 'misc'); const amount = Number(item.amount || 0); return <div className="todo-row todo-row-transaction" key={'transaction-' + item.id}><div className="todo-date"><strong>{new Date(item.transaction_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</strong><small>{formatDate(item.transaction_date)}</small></div><div className="todo-item-meta"><strong>{item.name || 'Credit card transaction'}</strong><small>{cardNames.get(item.card_id) || 'Credit card'} · {category.emoji} {category.label}{item.notes ? ' · ' + item.notes : ''}</small></div><strong className={amount < 0 ? 'todo-amount negative' : 'todo-amount'}>{formatPlainAmount(amount)}</strong><span className="muted todo-transaction-label">Future transaction</span></div> } const account = accountMap.get(item.account_id); const category = transactionType(item.category || 'misc'); const amount = Number(item.planned_amount || 0); const isEditing = editingId === item.id; return isEditing ? <div className="todo-row todo-row-editing" key={item.id}><div className="todo-date"><SingleDatePicker value={editingForm.date} onChange={(value) => changeEdit({ target: { name: 'date', value } })} dateFormat="MMM d, yyyy" customInput={<Form.Control readOnly aria-label="Planned ledger date" />} /></div><div className="todo-edit-meta"><Form.Control className="todo-edit-name" name="name" value={editingForm.name} onChange={changeEdit} placeholder="Name" aria-label="Planned ledger item name" maxLength={120} /><Form.Select name="accountId" value={editingForm.accountId} onChange={changeEdit} aria-label="Planned ledger account">{accounts.map((option) => <option value={option.id} key={option.id}>{option.name}</option>)}</Form.Select><Form.Select name="category" value={editingForm.category} onChange={changeEdit} aria-label="Planned ledger type">{TRANSACTION_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label} {type.emoji}</option>)}</Form.Select></div><InputGroup className="todo-edit-amount"><InputGroup.Text>{currencySymbol(accountMap.get(editingForm.accountId)?.currency || account?.currency)}</InputGroup.Text><Form.Control name="amount" type="number" step="0.01" value={editingForm.amount} onChange={changeEdit} aria-label="Planned amount" disabled={item.source_type === 'card_payment'} /></InputGroup><div className="todo-row-actions"><Button type="button" size="sm" variant="primary" onClick={() => saveEdit(item)} disabled={savingId === item.id}>{savingId === item.id ? 'Saving...' : 'Save'}</Button><Button type="button" size="sm" variant="outline-secondary" onClick={cancelEdit} disabled={savingId === item.id}>Cancel</Button></div></div> : <div className="todo-row" key={item.id}><div className="todo-date"><strong>{new Date(item.ledger_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</strong><small>{formatDate(item.ledger_date)}</small></div><div className="todo-item-meta"><strong>{item.description || 'Ledger item'}</strong><small>{accountNames.get(item.account_id) || 'Bank account'} · {category.emoji} {category.label}{item.notes ? ' · ' + item.notes : ''}</small></div><strong className={amount < 0 ? 'todo-amount negative' : 'todo-amount'}>{formatAccountAmount(account?.currency, amount)}</strong><div className="todo-row-actions"><Button type="button" size="sm" variant="outline-primary" className="todo-edit-button" onClick={() => beginEdit(item)}>Edit</Button><Button type="button" size="sm" variant="outline-success" className="todo-realize-button" onClick={() => realize(item)} disabled={realizingId === item.id}>{realizingId === item.id ? 'Realizing...' : 'Realize'}</Button></div></div>})}</div></section>}</div>
}

function PlanView({ accounts, ledger, selectedAccount, loading, openAddAccount, openAccount, openTransfer, openNewLedger, closeAccount, openEditAccount, ledgerMonth, setLedgerMonth, changeLedgerForm, ledgerForm, swapLedgerAmounts, updateLedgerAmountInline, updateLedgerCategoryInline, updateLedgerCashflowInline, swapLedgerItemAmounts, saveLedgerItem, ledgerBusy, editingLedger, editLedgerItem, deleteLedgerItem, copyLedgerItem, copyRecurringLedger, setLedgerItemToToday, cancelLedgerEdit }) {
  const activeKey = selectedAccount?.id || accounts[0]?.id
  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Financial plan</p><h1>Plan</h1><p className="muted">Manage bank accounts, balances, and monthly ledger plans.</p></div><Button variant="primary" className="plan-add-account-trigger" onClick={openAddAccount}>Add bank account</Button></div>{loading ? <p className="loading">Loading accounts...</p> : accounts.length === 0 ? <section className="empty-state"><div className="empty-icon">▤</div><h2>No bank accounts yet</h2><p className="muted">Add an account to start planning balances and ledger activity.</p><Button variant="primary" className="plan-add-account-trigger" onClick={openAddAccount}>Add bank account</Button></section> : <Tabs activeKey={activeKey} onSelect={(key) => { const account = accounts.find((item) => item.id === key); if (account) openAccount(account) }} className="plan-account-tabs">{accounts.map((account) => <Tab eventKey={account.id} title={account.name} key={account.id}><BankAccountWorkspace accounts={accounts} account={account} ledger={ledger.filter((item) => item.account_id === account.id)} month={ledgerMonth} setMonth={setLedgerMonth} openEditAccount={openEditAccount} openTransfer={openTransfer} openNewLedger={openNewLedger} ledgerForm={ledgerForm} changeLedgerForm={changeLedgerForm} swapLedgerAmounts={swapLedgerAmounts} updateLedgerAmountInline={updateLedgerAmountInline} swapLedgerItemAmounts={swapLedgerItemAmounts} updateLedgerCategoryInline={updateLedgerCategoryInline} updateLedgerCashflowInline={updateLedgerCashflowInline} saveLedgerItem={saveLedgerItem} ledgerBusy={ledgerBusy} editingLedger={editingLedger} editLedgerItem={editLedgerItem} deleteLedgerItem={deleteLedgerItem} copyLedgerItem={copyLedgerItem} copyRecurringLedger={copyRecurringLedger} setLedgerItemToToday={setLedgerItemToToday} cancelLedgerEdit={cancelLedgerEdit} close={closeAccount} /></Tab>)}</Tabs>}</div>
}

function LedgerItemModal({ accounts, account, form, changeForm, save, busy, editing, cancel, swapAmounts }) {
  return <Modal show onHide={cancel} centered size="lg"><Modal.Header closeButton><Modal.Title>{editing ? 'Edit ledger item' : 'Add ledger item'}</Modal.Title></Modal.Header><Modal.Body><Form className="ledger-entry-form" onSubmit={save}><div className="ledger-form-two-col"><Form.Group><Form.Label htmlFor="ledger-modal-account">Bank account</Form.Label><Form.Select id="ledger-modal-account" name="accountId" value={form.accountId || account.id} onChange={changeForm}>{accounts.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</Form.Select></Form.Group><Form.Group><Form.Label htmlFor="ledger-modal-description">Description</Form.Label><Form.Control id="ledger-modal-description" name="description" value={form.description} onChange={changeForm} placeholder="e.g. Rent" maxLength={120} /></Form.Group><Form.Group className="ledger-single-date-field"><Form.Label htmlFor="ledger-modal-date">Date</Form.Label><SingleDatePicker id="ledger-modal-date" value={form.date} onChange={(value) => changeForm({ target: { name: 'date', value } })} onChangeRaw={(event) => { const parsed = parseUserDate(event?.target?.value || ''); if (parsed) changeForm({ target: { name: 'date', value: formatIsoDate(parsed) } }) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="M/D or M/D/YYYY" customInput={<Form.Control readOnly />} required /></Form.Group><Form.Group><Form.Label htmlFor="ledger-modal-cashflow">Cashflow month (optional)</Form.Label><DatePicker id="ledger-modal-cashflow" selected={parseMonth(form.cashflowMonth)} onChange={(date) => changeForm({ target: { name: 'cashflowMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} isClearable /></Form.Group><Form.Group><Form.Label htmlFor="ledger-modal-notes">Notes (optional)</Form.Label><Form.Control as="textarea" rows={2} id="ledger-modal-notes" name="notes" value={form.notes} onChange={changeForm} placeholder="Add a note" maxLength={500} /></Form.Group><div className="ledger-category-field"><CategoryPicker label="Category" value={form.category || 'misc'} onChange={(value) => changeForm({ target: { name: 'category', value } })} /></div></div><div className="ledger-amount-triplet"><Form.Group><Form.Label htmlFor="ledger-modal-realized">Realized amount</Form.Label><InputGroup><InputGroup.Text>{currencySymbol(account.currency)}</InputGroup.Text><Form.Control id="ledger-modal-realized" name="realizedAmount" type="number" inputMode="text" step="0.01" value={form.realizedAmount} onChange={changeForm} placeholder="0.00" /></InputGroup></Form.Group><Button type="button" variant="outline-secondary" size="sm" className="ledger-swap-button" onClick={swapAmounts} title="Swap realized and planned amounts" aria-label="Swap realized and planned amounts">⇄</Button><Form.Group><Form.Label htmlFor="ledger-modal-planned">Planned amount</Form.Label><InputGroup><InputGroup.Text>{currencySymbol(account.currency)}</InputGroup.Text><Form.Control id="ledger-modal-planned" name="plannedAmount" type="number" inputMode="text" step="0.01" value={form.plannedAmount} onChange={changeForm} placeholder="0.00" /></InputGroup></Form.Group></div><Form.Group className="mt-3"><Form.Label htmlFor="ledger-modal-cashflow-amount">Cashflow</Form.Label><InputGroup><InputGroup.Text>{currencySymbol(account.currency)}</InputGroup.Text><Form.Control id="ledger-modal-cashflow-amount" name="cashflowAmount" type="number" inputMode="text" step="0.01" value={form.cashflowAmount} onChange={changeForm} placeholder="Optional signed Sankey amount" /></InputGroup><Form.Text className="text-muted">Optional signed override used for this ledger item in Cashflow. Negative values subtract from the category total.</Form.Text></Form.Group><label className="native-recurring-check"><input type="checkbox" id="ledger-modal-recurring" name="recurring" checked={form.recurring} onChange={changeForm} /> <span>Recurring item</span></label><div className="d-flex justify-content-end gap-2 mt-4"><Button type="button" variant="outline-secondary" onClick={cancel}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Add ledger item'}</Button></div></Form></Modal.Body></Modal>
}

function TransferModal({ accounts, form, setForm, save, busy, close }) {
  const source = accounts.find((account) => account.id === form.sourceAccountId)
  const destinations = accounts.filter((account) => account.id !== form.sourceAccountId && (account.currency || 'USD') === (source?.currency || 'USD'))
  const update = (name, value) => setForm((current) => ({ ...current, [name]: value }))
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title>Transfer between accounts</Modal.Title></Modal.Header><Modal.Body><Form onSubmit={save}><Form.Group className="mb-3"><Form.Label>From</Form.Label><Form.Control value={source?.name || ''} readOnly /></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="transfer-destination">To</Form.Label><Form.Select id="transfer-destination" value={form.destinationAccountId} onChange={(event) => update('destinationAccountId', event.target.value)} required><option value="">Choose destination</option>{destinations.map((account) => <option value={account.id} key={account.id}>{account.name} ({account.currency || 'USD'})</option>)}</Form.Select></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="transfer-description">Description</Form.Label><Form.Control id="transfer-description" value={form.description} onChange={(event) => update('description', event.target.value)} maxLength={120} /></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="transfer-kind">Transfer type</Form.Label><Form.Select id="transfer-kind" value={form.kind} onChange={(event) => update('kind', event.target.value)}><option value="realized">Realized transfer</option><option value="planned">Planned transfer</option></Form.Select></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="transfer-date">Date</Form.Label><SingleDatePicker id="transfer-date" value={form.date} onChange={(value) => update('date', value)} onChangeRaw={(event) => { const parsed = parseUserDate(event?.target?.value || ''); if (parsed) update('date', formatIsoDate(parsed)) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="M/D or M/D/YYYY" customInput={<Form.Control readOnly />} required /></Form.Group><Form.Group><Form.Label htmlFor="transfer-amount">Amount ({currencySymbol(source?.currency)})</Form.Label><InputGroup><InputGroup.Text>{currencySymbol(source?.currency)}</InputGroup.Text><Form.Control id="transfer-amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} required /></InputGroup></Form.Group>{destinations.length === 0 && <Alert variant="warning" className="mt-3 mb-0">Add another bank account with the same currency before creating a transfer.</Alert>}<Button type="submit" variant="primary" className="w-100 mt-4" disabled={busy || destinations.length === 0}>{busy ? 'Saving...' : 'Record transfer'}</Button></Form></Modal.Body></Modal>
}

function AddBankAccountModal({ form, setForm, editingAccount, save, busy, close }) {
  const [balanceAdjustment, setBalanceAdjustment] = useState('')
  const update = (name, value) => setForm((current) => ({ ...current, [name]: value }))
  const addBalanceAdjustment = () => {
    const base = Number(String(form.startingBalance || 0).replace(/[$,]/g, ''))
    const adjustment = Number(String(balanceAdjustment || 0).replace(/[$,]/g, ''))
    if (!Number.isFinite(base) || !Number.isFinite(adjustment)) return
    setForm((current) => ({ ...current, startingBalance: String((base + adjustment).toFixed(2)) }))
    setBalanceAdjustment('')
  }
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title>{editingAccount ? 'Edit bank details' : 'Add bank account'}</Modal.Title></Modal.Header><Modal.Body><Form onSubmit={save}><Form.Group className="mb-3"><Form.Label htmlFor="bank-account-name">Account name</Form.Label><Form.Control id="bank-account-name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Main checking" maxLength={100} required /></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="bank-account-number">Account number</Form.Label><Form.Control id="bank-account-number" type="text" inputMode="numeric" autoComplete="off" value={form.accountNumber} onChange={(event) => update('accountNumber', event.target.value)} required /></Form.Group><Form.Group className="mb-3"><Form.Label htmlFor="bank-routing-number">Routing number</Form.Label><Form.Control id="bank-routing-number" type="text" inputMode="numeric" autoComplete="off" value={form.routingNumber} onChange={(event) => update('routingNumber', event.target.value)} required /></Form.Group><Form.Group><Form.Label htmlFor="bank-starting-balance">Starting balance</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="bank-starting-balance" type="number" step="0.01" value={form.startingBalance} onChange={(event) => update('startingBalance', event.target.value)} placeholder="0.00" required /></InputGroup></Form.Group>{editingAccount && <Form.Group className="mt-3"><Form.Label htmlFor="bank-make-current">Make current</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="bank-make-current" type="number" inputMode="decimal" step="0.01" value={form.makeCurrent || ''} onChange={(event) => update('makeCurrent', event.target.value)} placeholder="Current balance" /></InputGroup><Form.Text className="text-muted">Updates the starting balance so the current balance equals this amount after realized ledger items.</Form.Text></Form.Group>}<Form.Group className="mt-2"><Form.Label htmlFor="bank-balance-adjustment">Adjust starting balance</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="bank-balance-adjustment" type="number" inputMode="decimal" step="0.01" value={balanceAdjustment} onChange={(event) => setBalanceAdjustment(event.target.value)} placeholder="+/- amount" /><Button type="button" variant="outline-secondary" onClick={addBalanceAdjustment}>Add</Button></InputGroup></Form.Group><Form.Group className="mt-3"><Form.Label htmlFor="bank-minimum-balance">Minimum balance</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="bank-minimum-balance" type="number" step="0.01" value={form.minimumBalance} onChange={(event) => update('minimumBalance', event.target.value)} placeholder="0.00" /></InputGroup></Form.Group><Form.Group className="mt-3"><Form.Label htmlFor="bank-currency">Currency</Form.Label><Form.Select id="bank-currency" value={form.currency} onChange={(event) => update('currency', event.target.value)}>{ACCOUNT_CURRENCIES.map((currencyOption) => <option value={currencyOption.code} key={currencyOption.code}>{currencyOption.code} — {currencyOption.label}</option>)}</Form.Select></Form.Group><Alert variant="warning" className="mt-3 mb-0">Account and routing numbers are sensitive financial data. Store them only if you understand your database access and security requirements.</Alert><Button type="submit" variant="primary" className="w-100 mt-4" disabled={busy}>{busy ? 'Saving...' : editingAccount ? 'Save bank details' : 'Add account'}</Button></Form></Modal.Body></Modal>
}

function BankAccountWorkspace({ accounts, account, ledger, month, setMonth, openEditAccount, openTransfer, openNewLedger, updateLedgerAmountInline, swapLedgerItemAmounts, updateLedgerCategoryInline, updateLedgerCashflowInline, ledgerForm, changeLedgerForm, swapLedgerAmounts, saveLedgerItem, ledgerBusy, editingLedger, editLedgerItem, deleteLedgerItem, copyLedgerItem, copyRecurringLedger, setLedgerItemToToday, cancelLedgerEdit, close }) {
  const [ledgerSortDirection, setLedgerSortDirection] = useState('oldest')
  const [ledgerAmountFilter, setLedgerAmountFilter] = useState('')
  const [ledgerDescriptionFilter, setLedgerDescriptionFilter] = useState('')
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState('all')
  const [ledgerSignFilter, setLedgerSignFilter] = useState('all')
  const [ledgerRecurringFilter, setLedgerRecurringFilter] = useState('all')
  const [inlineAmountEdit, setInlineAmountEdit] = useState(null)
  const [mobilePlanToolsOpen, setMobilePlanToolsOpen] = useState(false)
  const safeLedger = ledger.filter(Boolean)
  const balances = accountBalances(account, safeLedger)
  const chronologicalMonthItems = safeLedger.filter((item) => item.ledger_date && item.ledger_date.slice(0, 7) === month).sort((left, right) => left.ledger_date.localeCompare(right.ledger_date) || String(left.created_at).localeCompare(String(right.created_at)))
  const monthItems = [...chronologicalMonthItems].sort((left, right) => { const dateOrder = left.ledger_date.localeCompare(right.ledger_date); const createdOrder = String(left.created_at).localeCompare(String(right.created_at)); const order = dateOrder || createdOrder; return ledgerSortDirection === 'newest' ? -order : order })
  const amountQuery = ledgerAmountFilter.trim()
  const descriptionQuery = ledgerDescriptionFilter.trim().toLowerCase()
  const filteredMonthItems = monthItems.filter((item) => { const realized = Number(item.realized_amount || 0); const planned = Number(item.planned_amount || 0); const net = realized + planned; const typeMatches = ledgerTypeFilter === 'all' || (ledgerTypeFilter === 'realized' ? realized !== 0 : planned !== 0); const signMatches = ledgerSignFilter === 'all' || (ledgerSignFilter === 'positive' ? net > 0 : net < 0); const recurringMatches = ledgerRecurringFilter === 'all' || (ledgerRecurringFilter === 'recurring' ? Boolean(item.recurring) : !item.recurring); const amountMatches = !amountQuery || [realized, planned, net].some((amount) => String(amount).includes(amountQuery)); const descriptionMatches = !descriptionQuery || (item.description || '').toLowerCase().includes(descriptionQuery); return typeMatches && signMatches && recurringMatches && amountMatches && descriptionMatches })
  const today = formatIsoDate(new Date())
  const currentTemporalItemId = filteredMonthItems.filter((item) => item.ledger_date <= today).sort((left, right) => right.ledger_date.localeCompare(left.ledger_date) || String(right.created_at).localeCompare(String(left.created_at)))[0]?.id
  let runningBalance = Number(account.starting_balance || 0)
  const runningBalances = new Map()
  ;[...safeLedger].sort((left, right) => left.ledger_date.localeCompare(right.ledger_date) || String(left.created_at).localeCompare(String(right.created_at))).forEach((item) => { runningBalance += Number(item.realized_amount || 0) + Number(item.planned_amount || 0); runningBalances.set(item.id, runningBalance) })
  const firstMonthItem = chronologicalMonthItems[0]
  const openingBalance = firstMonthItem ? runningBalances.get(firstMonthItem.id) - Number(firstMonthItem.realized_amount || 0) - Number(firstMonthItem.planned_amount || 0) : Number(account.starting_balance || 0)
  const ledgerGroups = filteredMonthItems.reduce((groups, item) => { (groups[item.ledger_date] ||= []).push(item); return groups }, {})
  const shiftLedgerMonth = (offset) => { const date = parseMonth(month); date.setMonth(date.getMonth() + offset); setMonth(formatIsoMonth(date)) }
  const goToCurrentMonth = () => { const date = new Date(); date.setDate(1); setMonth(formatIsoMonth(date)) }
  const scrollToCurrentLedgerItem = () => { const currentItem = document.getElementById('plan-ledger-current-' + account.id); if (currentItem) currentItem.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }) }

  const minimumBalance = Number(account.minimum_balance || 0)
  const predictedEom = predictedEndOfMonthBalance(account, safeLedger, month)
  return <div className="plan-account-workspace"><section className="content-card plan-account-details"><div className="account-workspace-compact-row"><div className="account-workspace-header"><div><div className="account-title-row"><h2>{account.name}</h2></div><p className="muted">{maskAccountNumber(account.account_number)}</p></div></div><div className="account-modal-summary"><div><small>Current</small><strong>{formatAccountAmount(account.currency, balances.current)}</strong></div><div><small>Predicted EOM</small><strong>{formatAccountAmount(account.currency, predictedEom)}</strong></div><div><small>Predicted horizon</small><strong>{formatAccountAmount(account.currency, balances.predicted)}</strong></div><div><small>Minimum</small><strong>{formatAccountAmount(account.currency, minimumBalance)}</strong></div></div><div className="account-workspace-actions d-flex gap-2"><Button variant="outline-primary" onClick={openEditAccount}>Edit</Button><Button variant="outline-primary" onClick={openTransfer}>Transfer</Button><Button variant="outline-secondary" onClick={close}>Close</Button></div></div>{predictedEom < minimumBalance && <Alert variant="danger">Predicted EOM balance {formatAccountAmount(account.currency, predictedEom)} is below the minimum balance of {formatAccountAmount(account.currency, minimumBalance)}.</Alert>}</section><section className="content-card plan-ledger-card todo-list-card"><div className="plan-month-toolbar"><div className="plan-month-picker"><Button type="button" variant="outline-secondary" onClick={goToCurrentMonth}>Today</Button><Button type="button" variant="outline-primary" onClick={scrollToCurrentLedgerItem} disabled={!currentTemporalItemId} title="Scroll to current date item">Current item</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftLedgerMonth(-1)}>‹</Button><DatePicker selected={parseMonth(month)} onChange={(date) => { if (date) setMonth(formatIsoMonth(date)) }} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftLedgerMonth(1)}>›</Button></div><div className="ledger-toolbar-actions"><Button type="button" variant="outline-secondary" className="mobile-plan-tools-trigger" onClick={() => setMobilePlanToolsOpen(true)} aria-label="Open plan tools">⚙</Button><Button variant="primary" onClick={openNewLedger}>Add ledger item</Button><Button variant="outline-primary" onClick={copyRecurringLedger}>Copy recurring to next month</Button></div></div><div className="ledger-filters"><Form.Control value={ledgerDescriptionFilter} onChange={(event) => setLedgerDescriptionFilter(event.target.value)} placeholder="Filter description" aria-label="Filter ledger description" /><Form.Control value={ledgerAmountFilter} onChange={(event) => setLedgerAmountFilter(event.target.value)} placeholder="Filter amount" aria-label="Filter ledger amount" /><ButtonGroup aria-label="Ledger type filter"><Button variant={ledgerTypeFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('all')}>All</Button><Button variant={ledgerTypeFilter === 'planned' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('planned')}>Planned</Button><Button variant={ledgerTypeFilter === 'realized' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('realized')}>Realized</Button></ButtonGroup><ButtonGroup aria-label="Ledger sign filter"><Button variant={ledgerSignFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('all')}>All</Button><Button variant={ledgerSignFilter === 'positive' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('positive')}>Positive</Button><Button variant={ledgerSignFilter === 'negative' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('negative')}>Negative</Button></ButtonGroup><ButtonGroup aria-label="Ledger recurring filter"><Button variant={ledgerRecurringFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('all')}>All</Button><Button variant={ledgerRecurringFilter === 'recurring' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('recurring')}>Recurring</Button><Button variant={ledgerRecurringFilter === 'not_recurring' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('not_recurring')}>Not recurring</Button></ButtonGroup></div><div className="history-heading ledger-history-heading"><div className="ledger-history-title"><h3>{formatMonth(month + '-01')}</h3><span>{filteredMonthItems.length}</span></div><ButtonGroup className="ledger-sort-toggle" aria-label="Ledger date sort"><Button type="button" variant={ledgerSortDirection === 'newest' ? 'primary' : 'outline-secondary'} title="Newest first" aria-label="Newest first" onClick={() => setLedgerSortDirection('newest')}>↓</Button><Button type="button" variant={ledgerSortDirection === 'oldest' ? 'primary' : 'outline-secondary'} title="Oldest first" aria-label="Oldest first" onClick={() => setLedgerSortDirection('oldest')}>↑</Button></ButtonGroup></div>{filteredMonthItems.length === 0 ? <p className="muted">No ledger items match these filters.</p> : <div className="ledger-table-wrap"><div className="ledger-opening-balance">Opening balance {formatAccountAmount(account.currency, openingBalance)}</div><Table responsive hover size="sm" className="ledger-table"><thead><tr><th>Date</th><th>Description</th><th>Notes</th><th>Category</th><th>Cashflow</th><th className="text-center">Recurring</th><th className="text-center">Copied</th><th className="text-end">Realized</th><th className="text-end">Planned</th><th className="text-end">Balance</th><th className="ledger-table-actions-heading">Actions</th></tr></thead><tbody>{filteredMonthItems.map((item) => { const realizedAmount = Number(item.realized_amount || 0); const plannedAmount = Number(item.planned_amount || 0); const balanceAfter = runningBalances.get(item.id) ?? account.starting_balance; const copiedToNextMonth = Boolean(item.recurring && item.recurrence_id && safeLedger.some((candidate) => candidate.id !== item.id && candidate.account_id === item.account_id && candidate.recurrence_id === item.recurrence_id && candidate.ledger_date === nextMonthDate(item.ledger_date))); const belowMinimum = balanceAfter < minimumBalance; const positiveAmount = realizedAmount + plannedAmount > 0; const rowClass = (belowMinimum ? 'ledger-table-below-minimum ' : '') + (positiveAmount ? 'ledger-table-positive ' : '') + (item.id === currentTemporalItemId ? 'ledger-table-current-temporal ' : '') + 'ledger-table-row-editable'; const actionLabel = realizedAmount !== 0 && plannedAmount !== 0 ? 'Swap' : plannedAmount !== 0 ? 'Realize' : 'Plan'; return <tr key={item.id} id={item.id === currentTemporalItemId ? 'plan-ledger-current-' + account.id : undefined} className={rowClass} title="Double-click to edit" onDoubleClick={() => editLedgerItem(item)}><td><span className="ledger-date-full">{formatDate(item.ledger_date)}</span><span className="ledger-date-mobile">{formatShortDate(item.ledger_date)}</span></td><td>{item.description || 'Ledger item'}</td><td>{item.notes || '—'}</td><td>{transactionType(item.category || 'misc').label} {transactionType(item.category || 'misc').emoji}</td><td>{item.cashflow_month ? formatMonth(item.cashflow_month) : '—'}</td><td className="text-center" title={item.recurring ? 'Recurring' : 'Not recurring'}>{item.recurring ? '✓' : '—'}</td><td className="text-center" title={copiedToNextMonth ? 'Copied to next month' : 'Not copied to next month'}>{copiedToNextMonth ? '✓' : '—'}</td><td className="text-end">{realizedAmount === 0 ? null : formatAccountAmount(account.currency, realizedAmount)}</td><td className="text-end">{plannedAmount === 0 ? null : formatAccountAmount(account.currency, plannedAmount)}</td><td className="text-end">{formatAccountAmount(account.currency, balanceAfter)}</td><td className="ledger-mobile-amount-summary">{realizedAmount !== 0 ? <span>Realized {formatAccountAmount(account.currency, realizedAmount)}</span> : plannedAmount !== 0 ? <span>Planned {formatAccountAmount(account.currency, plannedAmount)}</span> : null}<span>Bal. {formatAccountAmount(account.currency, balanceAfter)}</span></td><td className="ledger-table-actions" onClickCapture={(event) => { console.debug('[Plan ledger Today] action-cell click captured', { target: event.target, itemId: item.id }); const todayButton = event.target.closest?.('[data-ledger-action="today"]'); console.debug('[Plan ledger Today] today button lookup', { found: Boolean(todayButton), itemId: item.id }); if (todayButton) { event.preventDefault(); event.stopPropagation(); console.debug('[Plan ledger Today] invoking handler from action-cell capture', { itemId: item.id }); void setLedgerItemToToday(item) } }}><div className="ledger-actions-desktop"><Button size="sm" variant="outline-secondary" title={actionLabel + ' ledger amount'} onClick={() => swapLedgerItemAmounts(item)} disabled={realizedAmount === 0 && plannedAmount === 0}>{actionLabel}</Button><Button type="button" size="sm" variant="outline-secondary" data-ledger-action="today" title="Set ledger date to today" onMouseDown={() => console.debug('[Plan ledger Today] button mousedown', { itemId: item.id })} onFocus={() => console.debug('[Plan ledger Today] button focused', { itemId: item.id })}>Today</Button><Button size="sm" variant="outline-secondary" onClick={() => copyLedgerItem(item)}>Copy</Button><Button size="sm" variant="outline-primary" onClick={() => editLedgerItem(item)}>Edit</Button><Button size="sm" variant="outline-danger" onClick={() => deleteLedgerItem(item)}>Delete</Button></div><details className="ledger-actions-menu"><summary title="Ledger actions" aria-label="Ledger actions">⋯</summary><div className="ledger-actions-menu-list"><Button size="sm" variant="outline-secondary" title={actionLabel + ' ledger amount'} onClick={() => swapLedgerItemAmounts(item)} disabled={realizedAmount === 0 && plannedAmount === 0}>{actionLabel}</Button><Button type="button" size="sm" variant="outline-secondary" data-ledger-action="today" title="Set ledger date to today" onMouseDown={() => console.debug('[Plan ledger Today] button mousedown', { itemId: item.id })} onFocus={() => console.debug('[Plan ledger Today] button focused', { itemId: item.id })}>Today</Button><Button size="sm" variant="outline-secondary" onClick={() => copyLedgerItem(item)}>Copy</Button><Button size="sm" variant="outline-primary" onClick={() => editLedgerItem(item)}>Edit</Button><Button size="sm" variant="outline-danger" onClick={() => deleteLedgerItem(item)}>Delete</Button></div></details></td></tr>})}</tbody></Table></div>}</section>{mobilePlanToolsOpen && <MobilePlanToolsModal account={account} balances={balances} predictedEom={predictedEom} minimumBalance={minimumBalance} openEditAccount={openEditAccount} openTransfer={openTransfer} closeAccount={close} openNewLedger={openNewLedger} copyRecurringLedger={copyRecurringLedger} ledgerDescriptionFilter={ledgerDescriptionFilter} setLedgerDescriptionFilter={setLedgerDescriptionFilter} ledgerAmountFilter={ledgerAmountFilter} setLedgerAmountFilter={setLedgerAmountFilter} ledgerTypeFilter={ledgerTypeFilter} setLedgerTypeFilter={setLedgerTypeFilter} ledgerSignFilter={ledgerSignFilter} setLedgerSignFilter={setLedgerSignFilter} ledgerRecurringFilter={ledgerRecurringFilter} setLedgerRecurringFilter={setLedgerRecurringFilter} ledgerSortDirection={ledgerSortDirection} setLedgerSortDirection={setLedgerSortDirection} canScrollToCurrentItem={Boolean(currentTemporalItemId)} scrollToCurrentLedgerItem={scrollToCurrentLedgerItem} close={() => setMobilePlanToolsOpen(false)} />} </div>}
function MobilePlanToolsModal({ account, balances, predictedEom, minimumBalance, openEditAccount, openTransfer, closeAccount, openNewLedger, copyRecurringLedger, ledgerDescriptionFilter, setLedgerDescriptionFilter, ledgerAmountFilter, setLedgerAmountFilter, ledgerTypeFilter, setLedgerTypeFilter, ledgerSignFilter, setLedgerSignFilter, ledgerRecurringFilter, setLedgerRecurringFilter, ledgerSortDirection, setLedgerSortDirection, canScrollToCurrentItem, scrollToCurrentLedgerItem, close }) {
  return <Modal show onHide={close} centered scrollable><Modal.Header closeButton><Modal.Title>{account.name} · Plan tools</Modal.Title></Modal.Header><Modal.Body><section className="content-card plan-mobile-account-details"><div className="account-workspace-header"><div><h2>{account.name}</h2><p className="muted">{maskAccountNumber(account.account_number)}</p></div><div className="account-workspace-actions d-flex gap-2"><Button variant="outline-primary" onClick={openEditAccount}>Edit</Button><Button variant="outline-primary" onClick={openTransfer}>Transfer</Button><Button variant="outline-secondary" onClick={closeAccount}>Close</Button></div></div><div className="account-modal-summary"><div><small>Current</small><strong>{formatAccountAmount(account.currency, balances.current)}</strong></div><div><small>Predicted EOM</small><strong>{formatAccountAmount(account.currency, predictedEom)}</strong></div><div><small>Predicted horizon</small><strong>{formatAccountAmount(account.currency, balances.predicted)}</strong></div><div><small>Minimum</small><strong>{formatAccountAmount(account.currency, minimumBalance)}</strong></div></div></section><div className="mobile-plan-tools-actions"><Button variant="primary" onClick={openNewLedger}>Add ledger item</Button><Button variant="outline-primary" onClick={copyRecurringLedger}>Copy recurring to next month</Button><Button variant="outline-primary" onClick={() => { scrollToCurrentLedgerItem(); close() }} disabled={!canScrollToCurrentItem}>Current item</Button></div><div className="ledger-filters"><Form.Control value={ledgerDescriptionFilter} onChange={(event) => setLedgerDescriptionFilter(event.target.value)} placeholder="Filter description" aria-label="Filter ledger description" /><Form.Control value={ledgerAmountFilter} onChange={(event) => setLedgerAmountFilter(event.target.value)} placeholder="Filter amount" aria-label="Filter ledger amount" /><ButtonGroup aria-label="Ledger type filter"><Button variant={ledgerTypeFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('all')}>All</Button><Button variant={ledgerTypeFilter === 'planned' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('planned')}>Planned</Button><Button variant={ledgerTypeFilter === 'realized' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerTypeFilter('realized')}>Realized</Button></ButtonGroup><ButtonGroup aria-label="Ledger sign filter"><Button variant={ledgerSignFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('all')}>All</Button><Button variant={ledgerSignFilter === 'positive' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('positive')}>Positive</Button><Button variant={ledgerSignFilter === 'negative' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerSignFilter('negative')}>Negative</Button></ButtonGroup><ButtonGroup aria-label="Ledger recurring filter"><Button variant={ledgerRecurringFilter === 'all' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('all')}>All</Button><Button variant={ledgerRecurringFilter === 'recurring' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('recurring')}>Recurring</Button><Button variant={ledgerRecurringFilter === 'not_recurring' ? 'primary' : 'outline-secondary'} onClick={() => setLedgerRecurringFilter('not_recurring')}>Not recurring</Button></ButtonGroup><ButtonGroup className="mobile-plan-sort-toggle" aria-label="Ledger date sort"><Button type="button" variant={ledgerSortDirection === 'newest' ? 'primary' : 'outline-secondary'} title="Newest first" aria-label="Newest first" onClick={() => setLedgerSortDirection('newest')}>↓</Button><Button type="button" variant={ledgerSortDirection === 'oldest' ? 'primary' : 'outline-secondary'} title="Oldest first" aria-label="Oldest first" onClick={() => setLedgerSortDirection('oldest')}>↑</Button></ButtonGroup></div></Modal.Body></Modal>
}


function InlineLedgerCashflow({ item, update }) {
  return <DatePicker selected={parseMonth(item.cashflow_month?.slice(0, 7))} onChange={(date) => update(item, date ? formatIsoMonth(date) : null)} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" placeholderText="Cashflow" isClearable customInput={<Form.Control readOnly className="ledger-cashflow-inline" />} />
}

function InlineLedgerAmount({ item, field, currency, editing, setEditing, update }) {
  const isEditing = editing?.id === item.id && editing?.field === field
  const value = item[field]
  const save = async (nextValue) => { const success = await update(item, field, nextValue ?? editing?.value ?? ''); if (success) setEditing(null) }
  if (isEditing) return <Form.Control className={field === 'realized_amount' ? 'inline-ledger-input realized-ledger-amount' : 'inline-ledger-input planned-ledger-amount'} size="sm" inputMode="decimal" type="number" step="0.01" autoFocus value={editing.value} onChange={(event) => setEditing((current) => ({ ...current, value: event.target.value }))} onBlur={(event) => save(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); save(event.currentTarget.value) } if (event.key === 'Escape') setEditing(null) }} />
  return <strong className={field === 'realized_amount' ? 'inline-ledger-amount realized-ledger-amount' : 'inline-ledger-amount planned-ledger-amount'} title="Double-click to edit" onDoubleClick={() => setEditing({ id: item.id, field, value: String(value ?? 0) })}>{formatAccountAmount(currency, value)}</strong>
}

function SettingsView(props) {
  return <div className="view-stack settings-view-shell"><LegacySettingsView {...props} /><MerchantMappingsSettings /></div>
}

function LegacySettingsView({ refreshCategories, cashbackCategories, refreshCashback }) {
  const [keys, setKeys] = useState([])
  const [name, setName] = useState('')
  const [revealedKey, setRevealedKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [categoryEdits, setCategoryEdits] = useState({})
  const [newCategory, setNewCategory] = useState({ slug: '', label: '', emoji: '•' })
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [cashbackEdits, setCashbackEdits] = useState({})
  const [newCashback, setNewCashback] = useState({ name: '', emoji: '💰', percentage: '' })
  const [cashbackBusy, setCashbackBusy] = useState(false)
  const endpoint = import.meta.env.VITE_SUPABASE_URL + '/functions/v1/api-keys'
  const categories = TRANSACTION_TYPES
  const categoryKey = categories.map((category) => category.value + ':' + category.label + ':' + category.emoji).join('|')
  const curlExample = [
    'curl -X POST "$VITE_SUPABASE_URL/functions/v1/transactions-api" \\\\',
    '  -H "Authorization: Bearer bn_live_your_key" \\\\',
    '  -H "Content-Type: application/json" \\\\',
    '  -d \'{"card_name":"Everyday Rewards","type":"grocery","name":"Market","date":"2026-10-06","amount":42.50}\''
  ].join('\\n')


  const request = async (method, body) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) throw new Error('Please sign in again before managing API keys.')
    const response = await fetch(endpoint, { method, headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error || 'API key request failed.')
    return result
  }

  const loadKeys = async () => {
    try { const result = await request('GET'); setKeys(result.keys || []) } catch (caught) { setError(caught.message) } finally { setLoading(false) }
  }
  useEffect(() => { loadKeys() }, [])
  useEffect(() => { setCategoryEdits(Object.fromEntries(categories.map((category) => [category.value, { label: category.label, emoji: category.emoji }]))) }, [categoryKey])
  const cashbackKey = cashbackCategories.map((category) => category.id + ':' + category.name + ':' + category.emoji + ':' + category.percentage).join('|')
  useEffect(() => { setCashbackEdits(Object.fromEntries(cashbackCategories.map((category) => [category.id, { name: category.name, emoji: category.emoji, percentage: String(category.percentage) }]))) }, [cashbackKey])

  const createKey = async (event) => {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true); setError(''); setRevealedKey('')
    try { const result = await request('POST', { name: name.trim() }); setKeys((current) => [result.record, ...current]); setRevealedKey(result.key); setName('') } catch (caught) { setError(caught.message) } finally { setBusy(false) }
  }
  const saveCategory = async (category) => {
    const edit = categoryEdits[category.value]
    if (!edit?.label.trim() || !edit.emoji.trim()) return
    setCategoryBusy(true); setError('')
    const response = await supabase.from('transaction_categories').update({ label: edit.label.trim(), emoji: edit.emoji.trim() }).eq('user_id', (await supabase.auth.getUser()).data.user?.id).eq('slug', category.value)
    setCategoryBusy(false)
    if (response.error) return setError(response.error.message)
    await refreshCategories()
  }

  const addCategory = async (event) => {
    event.preventDefault()
    const slug = newCategory.slug.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
    if (!slug || !newCategory.label.trim() || !newCategory.emoji.trim() || slug === 'misc') return setError('Enter a valid category; misc is reserved.')
    setCategoryBusy(true); setError('')
    const user = (await supabase.auth.getUser()).data.user
    const response = await supabase.from('transaction_categories').insert({ user_id: user.id, slug, label: newCategory.label.trim(), emoji: newCategory.emoji.trim(), sort_order: categories.length, is_active: true })
    setCategoryBusy(false)
    if (response.error) return setError(response.error.message)
    setNewCategory({ slug: '', label: '', emoji: '•' })
    await refreshCategories()
  }

  const deleteCategory = async (category) => {
    if (category.value === 'misc') return
    if (!window.confirm('Delete ' + category.label + '? Existing transactions will move to Misc.')) return
    setCategoryBusy(true); setError('')
    const user = (await supabase.auth.getUser()).data.user
    const transactions = await supabase.from('card_transactions').update({ type: 'misc' }).eq('user_id', user.id).eq('type', category.value)
    if (transactions.error) { setCategoryBusy(false); return setError(transactions.error.message) }
    const cards = await supabase.from('credit_cards').update({ default_category: 'misc' }).eq('user_id', user.id).eq('default_category', category.value)
    if (cards.error) { setCategoryBusy(false); return setError(cards.error.message) }
    const response = await supabase.from('transaction_categories').update({ is_active: false }).eq('user_id', user.id).eq('slug', category.value)
    setCategoryBusy(false)
    if (response.error) return setError(response.error.message)
    await refreshCategories()
  }

  const saveCashbackCategory = async (category) => {
    const edit = cashbackEdits[category.id]
    const percentage = Number(edit?.percentage)
    if (!edit?.name.trim() || !edit.emoji.trim() || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) return setError('Enter a name, emoji, and a percentage from 0 to 100.')
    setCashbackBusy(true); setError('')
    const response = await supabase.from('cashback_categories').update({ name: edit.name.trim(), emoji: edit.emoji.trim(), percentage }).eq('id', category.id)
    setCashbackBusy(false)
    if (response.error) return setError(response.error.message)
    await refreshCashback()
  }

  const addCashbackCategory = async (event) => {
    event.preventDefault()
    const name = newCashback.name.trim()
    const percentage = Number(newCashback.percentage)
    if (!name || !newCashback.emoji.trim() || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) return setError('Enter a name, emoji, and a percentage from 0 to 100.')
    const user = (await supabase.auth.getUser()).data.user
    setCashbackBusy(true); setError('')
    const response = await supabase.from('cashback_categories').insert({ user_id: user.id, name, emoji: newCashback.emoji.trim(), percentage })
    setCashbackBusy(false)
    if (response.error) return setError(response.error.message)
    setNewCashback({ name: '', emoji: '💰', percentage: '' })
    await refreshCashback()
  }

  const deleteCashbackCategory = async (category) => {
    if (!window.confirm('Delete ' + category.name + '? Existing transaction cashback selections will be cleared.')) return
    setCashbackBusy(true); setError('')
    const response = await supabase.from('cashback_categories').delete().eq('id', category.id)
    setCashbackBusy(false)
    if (response.error) return setError(response.error.message)
    await refreshCashback()
  }

  const revokeKey = async (id) => {
    if (!window.confirm('Revoke this API key? Existing integrations will stop working.')) return
    try { await request('PATCH', { id }); setKeys((current) => current.map((key) => key.id === id ? { ...key, revoked_at: new Date().toISOString() } : key)) } catch (caught) { setError(caught.message) }
  }

  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Account</p><h1>Settings</h1><p className="muted">Manage write-only API keys for importing transactions from trusted tools.</p></div></div><section className="content-card settings-section"><p className="eyebrow">Transaction categories</p><h2>Customize categories</h2><p className="muted">Edit labels and emoji, add categories, or delete categories. Misc is always preserved as the fallback.</p><div className="category-settings-list">{categories.map((category) => <div className="category-settings-row" key={category.value}><Form.Control value={categoryEdits[category.value]?.emoji || category.emoji} onChange={(event) => setCategoryEdits((current) => ({ ...current, [category.value]: { ...current[category.value], emoji: event.target.value } }))} aria-label={category.label + ' emoji'} maxLength={4} /><Form.Control value={categoryEdits[category.value]?.label || category.label} onChange={(event) => setCategoryEdits((current) => ({ ...current, [category.value]: { ...current[category.value], label: event.target.value } }))} aria-label={category.label + ' label'} /><Button size="sm" variant="outline-primary" disabled={categoryBusy} onClick={() => saveCategory(category)}>Save</Button>{category.value === 'misc' ? <span className="text-muted">Required</span> : <Button size="sm" variant="outline-danger" disabled={categoryBusy} onClick={() => deleteCategory(category)}>Delete</Button>}</div>)}</div><Form className="category-add-form" onSubmit={addCategory}><Form.Control value={newCategory.slug} onChange={(event) => setNewCategory((current) => ({ ...current, slug: event.target.value }))} placeholder="slug, e.g. pets" maxLength={40} required /><Form.Control value={newCategory.label} onChange={(event) => setNewCategory((current) => ({ ...current, label: event.target.value }))} placeholder="Label" maxLength={80} required /><Form.Control value={newCategory.emoji} onChange={(event) => setNewCategory((current) => ({ ...current, emoji: event.target.value }))} placeholder="Emoji" maxLength={4} required /><Button type="submit" variant="primary" disabled={categoryBusy}>Add category</Button></Form></section><section className="content-card settings-section"><p className="eyebrow">Cashback categories</p><h2>Manage cashback programs</h2><p className="muted">Create cashback programs with an emoji, name, and percentage. Assign them to cards from the card workspace.</p><div className="cashback-category-settings-list">{cashbackCategories.length === 0 ? <p className="muted">No cashback categories created.</p> : cashbackCategories.map((category) => <div className="cashback-category-settings-row" key={category.id}><Form.Control value={cashbackEdits[category.id]?.emoji ?? category.emoji} onChange={(event) => setCashbackEdits((current) => ({ ...current, [category.id]: { ...current[category.id], emoji: event.target.value } }))} aria-label={category.name + ' emoji'} maxLength={8} /><Form.Control value={cashbackEdits[category.id]?.name ?? category.name} onChange={(event) => setCashbackEdits((current) => ({ ...current, [category.id]: { ...current[category.id], name: event.target.value } }))} aria-label={category.name + ' name'} maxLength={80} /><InputGroup><Form.Control type="number" min="0" max="100" step="0.01" value={cashbackEdits[category.id]?.percentage ?? category.percentage} onChange={(event) => setCashbackEdits((current) => ({ ...current, [category.id]: { ...current[category.id], percentage: event.target.value } }))} aria-label={category.name + ' percentage'} /><InputGroup.Text>%</InputGroup.Text></InputGroup><Button size="sm" variant="outline-primary" disabled={cashbackBusy} onClick={() => saveCashbackCategory(category)}>Save</Button><Button size="sm" variant="outline-danger" disabled={cashbackBusy} onClick={() => deleteCashbackCategory(category)}>Delete</Button></div>)}</div><Form className="cashback-category-add-form" onSubmit={addCashbackCategory}><Form.Control value={newCashback.emoji} onChange={(event) => setNewCashback((current) => ({ ...current, emoji: event.target.value }))} placeholder="Emoji" maxLength={8} required /><Form.Control value={newCashback.name} onChange={(event) => setNewCashback((current) => ({ ...current, name: event.target.value }))} placeholder="Name, e.g. Dining rewards" maxLength={80} required /><InputGroup><Form.Control type="number" min="0" max="100" step="0.01" value={newCashback.percentage} onChange={(event) => setNewCashback((current) => ({ ...current, percentage: event.target.value }))} placeholder="%" aria-label="New cashback percentage" required /><InputGroup.Text>%</InputGroup.Text></InputGroup><Button type="submit" variant="primary" disabled={cashbackBusy}>Add cashback category</Button></Form></section><section className="content-card settings-section"><p className="eyebrow">Transaction API keys</p><h2>Create an import key</h2><p className="muted">Keys can add transactions only. They cannot read, edit, or delete your data.</p><Form onSubmit={createKey} className="api-key-create-form"><Form.Control value={name} onChange={(event) => setName(event.target.value)} placeholder="Key name, e.g. Bank CSV importer" maxLength={80} required /><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Creating...' : 'Create API key'}</Button></Form>{error && <Alert variant="danger" className="mt-3">{error}</Alert>}{revealedKey && <Alert variant="success" className="mt-3"><strong>Copy this key now.</strong> It will not be shown again.<Form.Control className="mt-2" readOnly value={revealedKey} onFocus={(event) => event.target.select()} /></Alert>}</section><section className="content-card settings-section"><div className="history-heading"><h2>Your API keys</h2><span>{keys.length}</span></div>{loading ? <p className="muted">Loading keys...</p> : keys.length === 0 ? <p className="muted">No API keys created.</p> : <div className="api-key-list">{keys.map((key) => <div className="api-key-row" key={key.id}><div><strong>{key.name}</strong><small>{key.key_prefix}•••• · Created {formatDate(key.created_at.slice(0, 10))}{key.revoked_at ? ' · Revoked' : ''}</small></div>{key.revoked_at ? <span className="text-muted">Revoked</span> : <Button size="sm" variant="outline-danger" onClick={() => revokeKey(key.id)}>Revoke</Button>}</div>)}</div>}</section><section className="content-card settings-section"><p className="eyebrow">API usage</p><h2>Import transactions with curl</h2><p className="muted">Use the URL below with an API key created above. Replace the placeholders with your values.</p><pre className="api-example">{curlExample}</pre></section></div>
}

function MerchantMappingsSettings() {
  const [mappings, setMappings] = useState([])
  const [newMapping, setNewMapping] = useState({ merchantKey: '', category: 'misc' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const loadMappings = async () => {
    const response = await supabase.from('merchant_category_mappings').select('merchant_key, category, created_at, updated_at').order('merchant_key', { ascending: true })
    if (response.error) return setError(response.error.message)
    setMappings((response.data || []).map((mapping) => ({ ...mapping, originalKey: mapping.merchant_key })))
  }
  useEffect(() => { loadMappings() }, [])
  const normalizeKey = (value) => String(value || '').trim().toLowerCase()
  const saveMapping = async (mapping) => {
    const merchantKey = normalizeKey(mapping.merchant_key)
    if (!merchantKey || !mapping.category) return setError('Enter a merchant name and category.')
    setBusy(true); setError('')
    const user = (await supabase.auth.getUser()).data.user
    const response = await supabase.from('merchant_category_mappings').upsert({ user_id: user.id, merchant_key: merchantKey, category: mapping.category, updated_at: new Date().toISOString() }, { onConflict: 'user_id,merchant_key' }).select('merchant_key, category, created_at, updated_at').single()
    if (response.error) { setBusy(false); return setError(response.error.message) }
    if (mapping.originalKey && mapping.originalKey !== merchantKey) {
      const removeOld = await supabase.from('merchant_category_mappings').delete().eq('merchant_key', mapping.originalKey)
      if (removeOld.error) { setBusy(false); return setError(removeOld.error.message) }
    }
    setBusy(false)
    setMappings((current) => [...current.filter((item) => item.originalKey !== mapping.originalKey && item.merchant_key !== merchantKey), { ...response.data, originalKey: merchantKey }].sort((left, right) => left.merchant_key.localeCompare(right.merchant_key)))
  }
  const addMapping = async (event) => {
    event.preventDefault()
    await saveMapping({ merchant_key: newMapping.merchantKey, category: newMapping.category, originalKey: '' })
    setNewMapping({ merchantKey: '', category: 'misc' })
  }
  const deleteMapping = async (mapping) => {
    setBusy(true); setError('')
    const response = await supabase.from('merchant_category_mappings').delete().eq('merchant_key', mapping.originalKey || mapping.merchant_key)
    setBusy(false)
    if (response.error) return setError(response.error.message)
    setMappings((current) => current.filter((item) => item.originalKey !== (mapping.originalKey || mapping.merchant_key)))
  }
  return <section className="content-card settings-section"><p className="eyebrow">Merchant rules</p><h2>Merchant category mapping</h2><p className="muted">Map a merchant name to a transaction category. Keys are matched case-insensitively, for example <strong>amazon</strong> → Shopping.</p>{error && <Alert variant="danger" className="mt-3">{error}</Alert>}<div className="merchant-mapping-list">{mappings.length === 0 ? <p className="muted">No merchant mappings created.</p> : mappings.map((mapping) => <div className="merchant-mapping-row" key={mapping.originalKey}><Form.Control value={mapping.merchant_key} onChange={(event) => setMappings((current) => current.map((item) => item.originalKey === mapping.originalKey ? { ...item, merchant_key: event.target.value } : item))} aria-label="Merchant name" maxLength={120} /><Form.Select value={mapping.category} onChange={(event) => setMappings((current) => current.map((item) => item.originalKey === mapping.originalKey ? { ...item, category: event.target.value } : item))} aria-label="Mapped transaction category">{TRANSACTION_TYPES.map((category) => <option value={category.value} key={category.value}>{category.label} {category.emoji}</option>)}</Form.Select><Button size="sm" variant="outline-primary" disabled={busy} onClick={() => saveMapping(mapping)}>Save</Button><Button size="sm" variant="outline-danger" disabled={busy} onClick={() => deleteMapping(mapping)}>Delete</Button></div>)}</div><Form className="merchant-mapping-add-form" onSubmit={addMapping}><Form.Control value={newMapping.merchantKey} onChange={(event) => setNewMapping((current) => ({ ...current, merchantKey: event.target.value }))} placeholder="Merchant name, e.g. amazon" maxLength={120} required /><Form.Select value={newMapping.category} onChange={(event) => setNewMapping((current) => ({ ...current, category: event.target.value }))} aria-label="New merchant mapping category">{TRANSACTION_TYPES.map((category) => <option value={category.value} key={category.value}>{category.label} {category.emoji}</option>)}</Form.Select><Button type="submit" variant="primary" disabled={busy}>Add mapping</Button></Form></section>
}

function CashbackView({ assignments, cards, transactions }) {
  const [query, setQuery] = useState('')
  const today = formatIsoDate(new Date())
  const cardNames = new Map(cards.map((card) => [card.id, card.name]))
  const activeAssignments = assignments.filter((assignment) => (!assignment.starts_on || today >= assignment.starts_on) && (!assignment.ends_on || today <= assignment.ends_on))
  const normalizedQuery = query.trim().toLowerCase()
  const visibleAssignments = activeAssignments.filter((assignment) => { const categoryName = assignment.category?.name || ''; const cardName = cardNames.get(assignment.card_id) || ''; return !normalizedQuery || categoryName.toLowerCase().includes(normalizedQuery) || cardName.toLowerCase().includes(normalizedQuery) }).sort((left, right) => Number(right.category?.percentage || 0) - Number(left.category?.percentage || 0) || String(left.category?.name || '').localeCompare(String(right.category?.name || '')) || String(cardNames.get(left.card_id) || '').localeCompare(String(cardNames.get(right.card_id) || '')))
  const usageFor = (assignment) => transactions.filter((transaction) => transaction.card_id === assignment.card_id && transaction.cashback_category_id === assignment.cashback_category_id && (!assignment.starts_on || transaction.transaction_date >= assignment.starts_on) && (!assignment.ends_on || transaction.transaction_date <= assignment.ends_on)).reduce((sum, transaction) => sum + Number(transaction.cashback_amount || 0), 0)
  return <div className="view-stack cashback-view"><div className="page-heading"><div><p className="eyebrow">Rewards</p><h1>Cashback</h1><p className="muted">Find the best currently active cashback program for each category.</p></div><Form.Control className="cashback-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search category or card" aria-label="Search cashback category or card" /></div><section className="content-card cashback-summary"><strong>{visibleAssignments.length} active assignment{visibleAssignments.length === 1 ? '' : 's'}</strong><span>Ordered by cashback percentage</span></section>{visibleAssignments.length === 0 ? <section className="empty-state compact"><div className="empty-icon">💸</div><h2>No active cashback assignments</h2><p className="muted">Try another search or configure cashback on a card.</p></section> : <section className="content-card cashback-page-list"><div className="cashback-page-table">{visibleAssignments.map((assignment) => { const category = assignment.category; const percentage = Number(category?.percentage || 0); const earned = usageFor(assignment); const hasMaximum = assignment.max_cashback !== null && assignment.max_cashback !== undefined; const maximum = hasMaximum ? Number(assignment.max_cashback) : 0; const progress = hasMaximum ? maximum > 0 ? Math.min(100, Math.round((earned / maximum) * 100)) : earned > 0 ? 100 : 0 : 0; return <div className="cashback-page-row" key={assignment.id}><div className="cashback-page-category"><span className="cashback-page-emoji">{category?.emoji || '💰'}</span><div><strong>{category?.name || 'Cashback category'}</strong><small>{cardNames.get(assignment.card_id) || 'Card'}</small></div></div><strong className="cashback-page-percentage">{percentage}%</strong><div className="cashback-page-period"><span>{assignment.starts_on ? formatDate(assignment.starts_on) : 'Any date'} – {assignment.ends_on ? formatDate(assignment.ends_on) : 'Indefinite'}</span>{hasMaximum ? <><div className="cashback-page-usage"><span>Used {formatPlainAmount(earned)} of {formatPlainAmount(maximum)}</span><strong>{progress}%</strong></div><ProgressBar now={progress} variant={progress >= 100 ? 'success' : 'info'} /></> : <small>No maximum</small>}</div></div>})}</div></section>}</div>
}

function CashflowView({ month, setMonth, transactions, ledger, accounts, cards, openEditTransaction, refreshTransactions, transactionsLoading }) {
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedAverageCategory, setSelectedAverageCategory] = useState(null)
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]))
  const cardNames = new Map(cards.map((card) => [card.id, card.name]))
  const linksByKey = new Map()
  const sankeyCategoryTotals = new Map()
  const addLink = (source, target, value) => { if (!value) return; const key = source + '::' + target; linksByKey.set(key, (linksByKey.get(key) || 0) + Math.abs(Number(value))) }
  const addSankeyCategoryTotal = (category, value) => { if (!value) return; sankeyCategoryTotals.set(category.value, (sankeyCategoryTotals.get(category.value) || 0) + Number(value)) }
  const cashflowItems = [
    ...transactions.filter((transaction) => transaction.cashflow_month?.slice(0, 7) === month).map((transaction) => { const category = transactionType(transaction.type); const amount = Number(transaction.amount || 0); return { categoryKey: category.value, category, source: transaction, name: transaction.name, notes: transaction.notes || '', date: transaction.transaction_date, value: amount, kind: 'Transaction', direction: amount >= 0 ? 'Out' : 'In' } }),
    ...ledger.filter((item) => item.cashflow_month?.slice(0, 7) === month).map((item) => { const category = transactionType(item.category || 'misc'); const amount = item.cashflow_amount === null || item.cashflow_amount === undefined ? -(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)) : Number(item.cashflow_amount); return { categoryKey: category.value, category, name: item.description || 'Ledger item', notes: item.notes || '', date: item.ledger_date, accountName: accountNames.get(item.account_id) || 'Unknown account', value: amount, kind: 'Ledger item', direction: amount >= 0 ? 'Out' : 'In' } }),
  ] .filter((item) => item.value !== 0)
  transactions.filter((transaction) => transaction.cashflow_month?.slice(0, 7) === month).forEach((transaction) => { const category = transactionType(transaction.type); addSankeyCategoryTotal(category, Number(transaction.amount || 0)) })
  ledger.filter((item) => item.cashflow_month?.slice(0, 7) === month).forEach((item) => { const category = transactionType(item.category || 'misc'); const amount = item.cashflow_amount === null || item.cashflow_amount === undefined ? -(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)) : Number(item.cashflow_amount); addSankeyCategoryTotal(category, amount) })
  sankeyCategoryTotals.forEach((total, categoryValue) => { const category = transactionType(categoryValue); const label = category.emoji + ' ' + category.label; if (total >= 0) addLink('Cashflow', 'Out: ' + label, total); else addLink('In: ' + label, 'Cashflow', total) })
  const links = [...linksByKey.entries()].map(([key, value]) => { const [source, target] = key.split('::'); return { source, target, value } })
  const incomingTotal = links.filter((link) => link.target === 'Cashflow').reduce((sum, link) => sum + link.value, 0)
  const outgoingTotal = links.filter((link) => link.source === 'Cashflow').reduce((sum, link) => sum + link.value, 0)
  const rawNodeIds = [...new Set(links.flatMap((link) => [link.source, link.target]))]
  const nodeIdByRaw = new Map()
  const nodes = rawNodeIds.map((id) => { const incoming = id.startsWith('In: '); const outgoing = id.startsWith('Out: '); const total = incoming ? links.filter((link) => link.source === id).reduce((sum, link) => sum + link.value, 0) : outgoing ? links.filter((link) => link.target === id).reduce((sum, link) => sum + link.value, 0) : Math.max(incomingTotal, outgoingTotal); const baseLabel = id.replace(/^(In|Out): /, ''); const percentage = incoming ? (incomingTotal > 0 ? Math.round((total / incomingTotal) * 100) : 0) : (outgoing ? (outgoingTotal > 0 ? Math.round((total / outgoingTotal) * 100) : 0) : 0); const category = TRANSACTION_TYPES.find((item) => item.emoji + ' ' + item.label === baseLabel); const signedTotal = category && (incoming || outgoing) ? sankeyCategoryTotals.get(category.value) || 0 : total; const nodeId = id === 'Cashflow' ? id : baseLabel + (incoming ? '\u200b' : '\u200c'); nodeIdByRaw.set(id, nodeId); return { id: nodeId, flowAmount: total, signedAmount: signedTotal, label: baseLabel + ' · ' + formatPlainAmount(signedTotal) + ' (' + percentage + '%)' } }).sort((left, right) => right.flowAmount - left.flowAmount)
  const sankeyLinks = links.map((link) => ({ ...link, source: nodeIdByRaw.get(link.source) || link.source, target: nodeIdByRaw.get(link.target) || link.target }))
  const averageMonthKeys = Array.from({ length: 12 }, (_, index) => { const date = parseMonth(month); date.setMonth(date.getMonth() - index); return formatIsoMonth(date) }).reverse()
  const averageMonths = new Set(averageMonthKeys)
  const averageTotals = new Map()
  const averageActiveMonths = new Map()
  const averageMonthlyTotals = new Map()
  const averageMonthlyItems = new Map()
  const recordAverage = (key, monthKey, amount, item) => { if (!amount) return; averageTotals.set(key, (averageTotals.get(key) || 0) + amount); const activeMonths = averageActiveMonths.get(key) || new Set(); activeMonths.add(monthKey); averageActiveMonths.set(key, activeMonths); const monthly = averageMonthlyTotals.get(key) || new Map(); monthly.set(monthKey, (monthly.get(monthKey) || 0) + amount); averageMonthlyTotals.set(key, monthly); const monthlyItems = averageMonthlyItems.get(key) || new Map(); monthlyItems.set(monthKey, [...(monthlyItems.get(monthKey) || []), item]); averageMonthlyItems.set(key, monthlyItems) }
  transactions.filter((transaction) => averageMonths.has(transaction.cashflow_month?.slice(0, 7))).forEach((transaction) => { const category = transactionType(transaction.type); const monthKey = transaction.cashflow_month?.slice(0, 7); recordAverage(category.value, monthKey, Number(transaction.amount || 0), { categoryKey: category.value, category, source: transaction, name: transaction.name, notes: transaction.notes || '', date: transaction.transaction_date, value: Number(transaction.amount || 0), kind: 'Transaction', direction: Number(transaction.amount || 0) >= 0 ? 'Out' : 'In' }) })
  ledger.filter((item) => averageMonths.has(item.cashflow_month?.slice(0, 7))).forEach((item) => { const category = transactionType(item.category || 'misc'); const amount = item.cashflow_amount === null || item.cashflow_amount === undefined ? -(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)) : Number(item.cashflow_amount); recordAverage(category.value, item.cashflow_month?.slice(0, 7), amount, { categoryKey: category.value, category, source: item, name: item.description || 'Ledger item', notes: item.notes || '', date: item.ledger_date, accountName: accountNames.get(item.account_id) || 'Unknown account', value: amount, kind: 'Ledger item', direction: amount >= 0 ? 'Out' : 'In' }) })
  const categoryMap = new Map(TRANSACTION_TYPES.map((category) => [category.value, { ...category, items: [], total: 0 }]))
  cashflowItems.forEach((item) => { const existing = categoryMap.get(item.categoryKey) || { ...item.category, items: [], total: 0 }; existing.items.push(item); existing.total += item.value; categoryMap.set(item.categoryKey, existing) })
  const categoryOrder = new Map(TRANSACTION_TYPES.map((category, index) => [category.value, index]))
  const categories = [...categoryMap.values()].map((category) => ({ ...category, average: (averageTotals.get(category.value) || 0) / Math.max(1, averageActiveMonths.get(category.value)?.size || 0), monthlyTotals: averageMonthKeys.map((monthKey) => ({ month: monthKey, total: averageMonthlyTotals.get(category.value)?.get(monthKey) || 0 })), monthlyItems: Object.fromEntries(averageMonthKeys.map((monthKey) => [monthKey, averageMonthlyItems.get(category.value)?.get(monthKey) || []])), month, setMonth, transactions, ledger, accountNames, cardNames })).sort((left, right) => (categoryOrder.get(left.value) ?? 9999) - (categoryOrder.get(right.value) ?? 9999))
  const shiftCashflowMonth = (offset) => { const date = parseMonth(month); date.setMonth(date.getMonth() + offset); setMonth(formatIsoMonth(date)) }
  const monthName = parseMonth(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const openSankeyCategory = (datum) => {
    const ids = [datum?.id, datum?.source?.id, datum?.target?.id, datum?.source, datum?.target].filter(Boolean)
    const category = ids.map((id) => String(id).replace(/^(In|Out): /, '').replace(/[\u200b\u200c]/g, '')).map((label) => TRANSACTION_TYPES.find((item) => item.emoji + ' ' + item.label === label)).find(Boolean)
    if (category) setSelectedCategory(categories.find((item) => item.value === category.value) || null)
  }
  const sankeyNodeMagnitude = (node) => Math.abs(Number(node?.data?.flowAmount ?? node?.flowAmount ?? node?.value ?? 0))
  const sankeyNodeSort = (left, right) => sankeyNodeMagnitude(right) - sankeyNodeMagnitude(left)
  const sankeyData = { nodes, links: sankeyLinks }
  return <div className="view-stack cashflow-view"><div className="page-heading"><div><p className="eyebrow">Money movement</p><h1>Cashflow</h1><p className="muted">Visualize transactions and ledger entries assigned to a cashflow month.</p></div><div className="cashflow-month-picker"><Button type="button" variant="outline-secondary" title="Refresh transactions" aria-label="Refresh transactions" onClick={refreshTransactions} disabled={transactionsLoading}>↻</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous year" aria-label="Previous year" onClick={() => shiftCashflowMonth(-12)}>«</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftCashflowMonth(-1)}>‹</Button><DatePicker selected={parseMonth(month)} onChange={(date) => { if (date) setMonth(formatIsoMonth(date)) }} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftCashflowMonth(1)}>›</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next year" aria-label="Next year" onClick={() => shiftCashflowMonth(12)}>»</Button></div></div><section className="content-card cashflow-summary"><strong>{monthName}</strong><span>{links.length ? <><span className="cashflow-summary-amount" title={formatPlainAmount(incomingTotal)} aria-label={'Incoming ' + formatPlainAmount(incomingTotal)}>{formatCompactAmount(incomingTotal)}</span>{' in · '}<span className="cashflow-summary-amount" title={formatPlainAmount(outgoingTotal)} aria-label={'Outgoing ' + formatPlainAmount(outgoingTotal)}>{formatCompactAmount(outgoingTotal)}</span>{' out'}</> : 'No cashflow items assigned'}</span></section>{links.length === 0 && <section className="empty-state"><div className="empty-icon">⌁</div><h2>No cashflow data</h2><p className="muted">Assign a cashflow month to transactions or ledger entries to include them here.</p></section>}{links.length > 0 && <section className="content-card cashflow-chart"><ResponsiveSankey data={sankeyData} onClick={openSankeyCategory} margin={{ top: 24, right: 180, bottom: 24, left: 180 }} align="justify" colors={{ scheme: 'category10' }} nodeOpacity={1} nodeHoverOthersOpacity={0.35} nodeSort={sankeyNodeSort} nodeThickness={18} nodeSpacing={18} nodeBorderWidth={0} nodeLabel="label" labelPosition="outside" labelOrientation="horizontal" labelPadding={8} labelTextColor="var(--bs-body-color)" linkColor={{ from: 'color' }} linkOpacity={0.85} linkHoverOthersOpacity={0.2} enableLinkGradient={false} nodeTooltip={({ node }) => <div className="cashflow-tooltip"><strong>{node.data?.label || node.label || node.id}</strong><span>{formatPlainAmount(node.data?.signedAmount ?? node.value)}</span></div>} linkTooltip={({ link }) => <div className="cashflow-tooltip"><strong>{link.source.id} → {link.target.id}</strong><span>{formatPlainAmount(link.value)}</span></div>} /></section>}<section className="cashflow-category-grid">{categories.map((category) => <CashflowCategoryPanel category={category} key={category.value} onSeeAll={() => setSelectedCategory(category)} onShowAverage={() => setSelectedAverageCategory(category)} />)}</section>{selectedCategory && <CashflowCategoryModal category={selectedCategory} openEditTransaction={openEditTransaction} onShowAverage={() => { setSelectedAverageCategory(selectedCategory); setSelectedCategory(null) }} close={() => setSelectedCategory(null)} />}{selectedAverageCategory && <CashflowCategoryAverageModal category={selectedAverageCategory} onMonthOpen={(monthKey, monthItems) => { const items = monthItems || selectedAverageCategory.monthlyItems?.[monthKey] || []; setSelectedAverageCategory(null); setSelectedCategory({ ...selectedAverageCategory, items, total: items.reduce((sum, item) => sum + item.value, 0) }) }} close={() => setSelectedAverageCategory(null)} />}</div>
}

function CashflowAverageButton({ category, onClick, className = '' }) {
  return <Button type="button" variant="link" size="sm" className={'cashflow-category-average-button ' + className} onClick={onClick} aria-label={'Show 12 month average for ' + category.label}>Avg {formatPlainAmount(category.average)}/mo</Button>
}

function CashflowCategoryPanel({ category, onSeeAll, onShowAverage }) {
  const topItems = [...category.items].sort((left, right) => Math.abs(right.value) - Math.abs(left.value)).slice(0, 5)
  return <section className="content-card cashflow-category-panel"><div className="cashflow-category-heading"><div><span className="cashflow-category-emoji">{category.emoji}</span><strong>{category.label}</strong><CashflowAverageButton category={category} onClick={onShowAverage} /></div><strong>{formatPlainAmount(category.total)}</strong></div><div className="cashflow-category-items">{topItems.length === 0 ? <p className="muted">No activity this month.</p> : topItems.map((item, index) => <div className="cashflow-category-item" key={item.kind + '-' + item.date + '-' + item.name + '-' + index}><div><strong>{item.name}</strong><small>{item.kind}{item.kind === 'Ledger item' && item.accountName ? ' · ' + item.accountName : ''} · {formatDate(item.date)}{item.notes ? ' · ' + item.notes : ''}</small></div><span>{formatPlainAmount(item.value)}</span></div>)}</div><Button type="button" variant="outline-secondary" size="sm" className="cashflow-see-all" onClick={onSeeAll} disabled={!category.items.length}>See all ({category.items.length})</Button></section>
}

function CashflowCategoryAverageModal({ category, onMonthOpen, close }) {
  const [modalMonth, setModalMonth] = useState(category.month)
  const [valuesFlipped, setValuesFlipped] = useState(false)
  const monthKeys = Array.from({ length: 12 }, (_, index) => { const date = parseMonth(modalMonth); date.setMonth(date.getMonth() - index); return formatIsoMonth(date) }).reverse()
  const itemsForMonth = (monthKey) => [...category.transactions.filter((transaction) => transaction.cashflow_month?.slice(0, 7) === monthKey && transaction.type === category.value).map((transaction) => ({ categoryKey: category.value, category, source: transaction, name: transaction.name, notes: transaction.notes || '', date: transaction.transaction_date, value: Number(transaction.amount || 0), kind: 'Transaction' })), ...category.ledger.filter((item) => item.cashflow_month?.slice(0, 7) === monthKey && (item.category || 'misc') === category.value).map((item) => ({ categoryKey: category.value, category, source: item, name: item.description || 'Ledger item', notes: item.notes || '', date: item.ledger_date, accountName: category.accountNames.get(item.account_id) || 'Unknown account', value: item.cashflow_amount === null || item.cashflow_amount === undefined ? -(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)) : Number(item.cashflow_amount), kind: 'Ledger item' }))]
  const monthlyItems = Object.fromEntries(monthKeys.map((monthKey) => [monthKey, itemsForMonth(monthKey)]))
  const points = monthKeys.map((monthKey) => ({ month: monthKey, total: (valuesFlipped ? -1 : 1) * monthlyItems[monthKey].reduce((sum, item) => sum + item.value, 0) }))
  const activePoints = points.filter((point) => point.total !== 0)
  const average = activePoints.reduce((sum, point) => sum + point.total, 0) / Math.max(1, activePoints.length)
  const width = 720
  const height = 300
  const padding = { top: 24, right: 24, bottom: 54, left: 64 }
  const max = Math.max(1, ...points.map((point) => point.total))
  const min = Math.min(0, ...points.map((point) => point.total))
  const range = Math.max(1, max - min)
  const x = (index) => padding.left + (index / Math.max(1, points.length - 1)) * (width - padding.left - padding.right)
  const y = (value) => padding.top + ((max - value) / range) * (height - padding.top - padding.bottom)
  const linePoints = points.map((point, index) => x(index) + ',' + y(point.total)).join(' ')
  const shiftModalMonth = (offset) => { const date = parseMonth(modalMonth); date.setMonth(date.getMonth() + offset); const nextMonth = formatIsoMonth(date); setModalMonth(nextMonth); category.setMonth(nextMonth) }
  const changeModalMonth = (date) => { if (!date) return; const nextMonth = formatIsoMonth(date); setModalMonth(nextMonth); category.setMonth(nextMonth) }
  return <Modal show onHide={close} centered size="lg" dialogClassName="cashflow-average-modal-dialog"><Modal.Header closeButton><Modal.Title><span className="cashflow-category-emoji">{category.emoji}</span> {category.label} · 12 month average {formatPlainAmount(average)}/mo</Modal.Title><div className="cashflow-modal-month-picker"><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous year" aria-label="Previous year" onClick={() => shiftModalMonth(-12)}>«</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftModalMonth(-1)}>‹</Button><DatePicker selected={parseMonth(modalMonth)} onChange={changeModalMonth} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" aria-label="Cashflow average month" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftModalMonth(1)}>›</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next year" aria-label="Next year" onClick={() => shiftModalMonth(12)}>»</Button></div></Modal.Header><Modal.Body><div className="cashflow-average-actions"><Button type="button" size="sm" variant={valuesFlipped ? "primary" : "outline-secondary"} onClick={() => setValuesFlipped((current) => !current)} aria-pressed={valuesFlipped}>{valuesFlipped ? "Restore signs" : "Flip values"}</Button></div><div className="cashflow-average-chart-wrap"><svg className="cashflow-average-chart" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={'Monthly ' + category.label + ' totals for the last 12 months'}><polyline points={linePoints} fill="none" stroke="var(--bs-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{points.map((point, index) => <g key={point.month} className="cashflow-average-point" onDoubleClick={() => onMonthOpen(point.month, monthlyItems[point.month])}><circle cx={x(index)} cy={y(point.total)} r="5" fill="var(--bs-primary)" /><title>{formatMonth(point.month + '-01') + ': ' + formatPlainAmount(point.total)}</title><text x={x(index)} y={height - 22} textAnchor="middle" className="cashflow-chart-label">{formatMonth(point.month + '-01').split(' ')[0]}</text></g>)}</svg></div><Table responsive hover size="sm"><thead><tr><th>Month</th><th className="text-end">Total</th></tr></thead><tbody>{points.map((point) => <tr key={point.month} className="cashflow-average-month-row" onDoubleClick={() => onMonthOpen(point.month, monthlyItems[point.month])}><td>{formatMonth(point.month + '-01')}</td><td className="text-end">{formatPlainAmount(point.total)}</td></tr>)}</tbody></Table></Modal.Body></Modal>
}

function CashflowCategoryModal({ category, openEditTransaction, onShowAverage, close }) {
  const [modalMonth, setModalMonth] = useState(category.month)
  const items = [...category.transactions.filter((transaction) => transaction.cashflow_month?.slice(0, 7) === modalMonth && transaction.type === category.value).map((transaction) => ({ source: transaction, name: transaction.name, notes: transaction.notes || '', date: transaction.transaction_date, accountName: category.cardNames.get(transaction.card_id) || 'Unknown card', value: Number(transaction.amount || 0), kind: 'Transaction' })), ...category.ledger.filter((item) => item.cashflow_month?.slice(0, 7) === modalMonth && (item.category || 'misc') === category.value).map((item) => ({ source: item, name: item.description || 'Ledger item', notes: item.notes || '', date: item.ledger_date, accountName: category.accountNames.get(item.account_id) || 'Unknown account', value: item.cashflow_amount === null || item.cashflow_amount === undefined ? -(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)) : Number(item.cashflow_amount), kind: 'Ledger item' }))].filter((item) => item.value !== 0).sort((left, right) => left.date.localeCompare(right.date) || right.value - left.value)
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const shiftModalMonth = (offset) => { const date = parseMonth(modalMonth); date.setMonth(date.getMonth() + offset); const nextMonth = formatIsoMonth(date); setModalMonth(nextMonth); category.setMonth(nextMonth) }
  const changeModalMonth = (date) => { if (!date) return; const nextMonth = formatIsoMonth(date); setModalMonth(nextMonth); category.setMonth(nextMonth) }
  return <Modal show onHide={close} size="lg" scrollable dialogClassName="cashflow-category-modal-dialog"><Modal.Header closeButton><Modal.Title><span className="cashflow-category-emoji">{category.emoji}</span> {category.label} · {formatPlainAmount(total)}</Modal.Title><div className="cashflow-modal-month-picker"><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous year" aria-label="Previous year" onClick={() => shiftModalMonth(-12)}>«</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftModalMonth(-1)}>‹</Button><DatePicker selected={parseMonth(modalMonth)} onChange={changeModalMonth} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" aria-label="Cashflow detail month" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftModalMonth(1)}>›</Button><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next year" aria-label="Next year" onClick={() => shiftModalMonth(12)}>»</Button></div></Modal.Header><Modal.Body><Table responsive hover size="sm"><thead><tr><th>Name</th><th>Date</th><th>Account</th><th>Type</th><th>Notes</th><th className="text-end">Value</th></tr></thead><tbody>{items.map((item, index) => <tr key={item.kind + '-' + item.date + '-' + item.name + '-' + index} className={item.kind === 'Transaction' ? 'cashflow-detail-row clickable' : 'cashflow-detail-row'} onClick={item.kind === 'Transaction' ? () => { close(); openEditTransaction(item.source) } : undefined} onKeyDown={item.kind === 'Transaction' ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); close(); openEditTransaction(item.source) } } : undefined} tabIndex={item.kind === 'Transaction' ? 0 : undefined}><td>{item.name}</td><td>{formatDate(item.date)}</td><td>{item.accountName || '—'}</td><td>{item.kind}</td><td>{item.notes || '—'}</td><td className="text-end">{formatPlainAmount(item.value)}</td></tr>)}</tbody></Table></Modal.Body><Modal.Footer><CashflowAverageButton category={category} className="cashflow-category-average-footer" onClick={onShowAverage} /></Modal.Footer></Modal>
}

function SpendView({ transactions, ledger, limits, month, setMonth, loading, openLimits }) {
  const selectedDate = parseMonth(month)
  const monthName = selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const trackedTypes = TRANSACTION_TYPES.filter((type) => limits[type.value]?.tracked)
  const monthTransactions = transactions.filter((transaction) => transaction.cashflow_month?.slice(0, 7) === month)
  const monthLedger = ledger.filter((item) => item.cashflow_month?.slice(0, 7) === month)
  const amountForCategory = (category) => {
    const transactionTotal = monthTransactions.filter((transaction) => transaction.type === category).reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
    const ledgerTotal = monthLedger.filter((item) => item.category === category).reduce((sum, item) => { const amount = Number(item.realized_amount || 0) + Number(item.planned_amount || 0); return sum + (amount < 0 ? Math.abs(amount) : 0) }, 0)
    return transactionTotal + ledgerTotal
  }
  const trackedSpend = trackedTypes.reduce((total, type) => total + amountForCategory(type.value), 0)
  const limitedTypes = trackedTypes.filter((type) => limits[type.value]?.limit !== null && limits[type.value]?.limit !== undefined)
  const trackedLimit = limitedTypes.reduce((total, type) => total + Number(limits[type.value].limit), 0)
  const trackedPercentage = trackedLimit > 0 ? (trackedSpend / trackedLimit) * 100 : 0
  const monthProgress = monthElapsedPercent(month, new Date())
  const [breakdownCategory, setBreakdownCategory] = useState(null)
  const openBreakdown = (type) => setBreakdownCategory(type)
  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Monthly overview</p><h1>Spend</h1><p className="muted">Track the categories you choose. Only transactions and ledger items assigned to this cashflow month are included.</p></div><div className="spend-heading-actions"><DatePicker selected={selectedDate} onChange={(date) => { if (date) setMonth(formatIsoMonth(date)) }} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly aria-label="Spend month" />} /><Button variant="outline-primary" className="spend-limits-trigger" onClick={openLimits}>Tracking prefs</Button></div></div><section className="content-card month-progress-card"><div className="month-progress-header"><div><strong>{monthName}</strong><span>{monthProgress === 100 ? 'Month complete' : monthProgress === 0 ? 'Month has not started' : monthProgress + '% of the month elapsed'}</span></div><strong>{monthProgress}%</strong></div><ProgressBar now={monthProgress} variant="info" aria-label={monthProgress + '% of the month elapsed'} /></section>{loading ? <p className="loading">Loading spend...</p> : trackedTypes.length === 0 ? <section className="empty-state compact"><div className="empty-icon">◎</div><h2>No categories tracked</h2><p className="muted">Choose the categories you want to monitor in Tracking prefs.</p><Button variant="primary" onClick={openLimits}>Choose categories</Button></section> : <><section className="content-card tracked-spend-card"><div><span>Tracked spend</span><small>{trackedTypes.map((type) => type.label).join(' · ')}</small></div><div className="tracked-spend-metric"><strong>{formatAmount(trackedSpend)}</strong>{trackedLimit > 0 && <span>{Math.round(trackedPercentage)}% of limits</span>}</div>{trackedLimit > 0 && <ProgressBar now={Math.min(Math.max(trackedPercentage, 0), 100)} variant={trackedPercentage >= 100 ? 'danger' : trackedPercentage > 50 ? 'warning' : 'success'} />}</section>{loading ? <p className="loading">Loading spend...</p> : <div className="spend-grid">{trackedTypes.map((type) => { const spent = amountForCategory(type.value); const configuredLimit = limits[type.value]?.limit; const hasLimit = configuredLimit !== null && configuredLimit !== undefined; const percentage = hasLimit ? (Number(configuredLimit) > 0 ? (spent / Number(configuredLimit)) * 100 : spent > 0 ? 100 : 0) : 0; const variant = percentage >= 100 ? 'danger' : percentage > 50 ? 'warning' : 'success'; return <Card className="spend-category-card" key={type.value}><Card.Body><div className="spend-category-heading"><div><span className="spend-category-emoji">{type.emoji}</span><Card.Title>{type.label}</Card.Title></div>{hasLimit && <strong className="spend-percent">{Math.round(percentage)}%</strong>}</div><button type="button" className="spend-amount-button" onClick={() => openBreakdown(type)} aria-label={'Open ' + type.label + ' breakdown'}>{formatAmount(spent)}</button>{hasLimit && <ProgressBar now={Math.min(Math.max(percentage, 0), 100)} variant={variant} aria-label={Math.round(percentage) + '% of ' + type.label + ' limit'} />}<div className="spend-values"><span>Amount <strong>{formatAmount(spent)}</strong></span>{hasLimit ? <span>Limit <strong>{formatAmount(configuredLimit)}</strong></span> : <span className="muted">No limit</span>}</div></Card.Body></Card>})}</div>}</>}{breakdownCategory && <SpendBreakdownModal category={breakdownCategory} month={month} transactions={monthTransactions.filter((transaction) => transaction.type === breakdownCategory.value)} ledger={monthLedger.filter((item) => item.category === breakdownCategory.value && Number(item.realized_amount || 0) + Number(item.planned_amount || 0) < 0)} close={() => setBreakdownCategory(null)} />}</div>
}

function SpendBreakdownModal({ category, month, transactions, ledger, close }) {
  const transactionTotal = transactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
  const ledgerTotal = ledger.reduce((sum, item) => sum + Math.abs(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)), 0)
  const total = transactionTotal + ledgerTotal
  return <Modal show onHide={close} centered size="lg" scrollable><Modal.Header closeButton><Modal.Title><span className="spend-category-emoji">{category.emoji}</span> {category.label} breakdown</Modal.Title></Modal.Header><Modal.Body><p className="muted">Contributing items assigned to the {formatMonth(month + '-01')} cashflow month.</p><div className="spend-breakdown-total"><span>Total</span><strong>{formatAmount(total)}</strong></div>{transactions.length === 0 && ledger.length === 0 ? <p className="muted">No transactions or ledger items in this category for this month.</p> : <div className="transaction-list spend-breakdown-list">{transactions.map((transaction) => <div className="transaction-row" key={'transaction-' + transaction.id}><span className="transaction-emoji">{transactionType(transaction.type).emoji}</span><div className="transaction-meta"><strong>{transaction.name}</strong><small>Transaction · {formatDate(transaction.transaction_date)}{transaction.notes ? ' · ' + transaction.notes : ''}</small></div><strong className="transaction-amount">{formatAmount(transaction.amount)}</strong></div>)}{ledger.map((item) => { const amount = Math.abs(Number(item.realized_amount || 0) + Number(item.planned_amount || 0)); return <div className="transaction-row" key={'ledger-' + item.id}><span className="transaction-emoji">▣</span><div className="transaction-meta"><strong>{item.description || 'Ledger item'}</strong><small>Ledger · {formatDate(item.ledger_date)}{item.notes ? ' · ' + item.notes : ''}</small></div><strong className="transaction-amount">{formatAmount(amount)}</strong></div>})}</div>}</Modal.Body></Modal>
}

function monthElapsedPercent(month, now) {
  const current = formatIsoMonth(now)
  if (month < current) return 100
  if (month > current) return 0
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return Math.round((now.getDate() / days) * 100)
}

function SpendTrackingPrefsModal({ categories, limits, setLimits, save, busy, close }) {
  const updateCategory = (category, changes) => setLimits((current) => ({ ...current, [category]: { ...(current[category] || { tracked: false, limit: null }), ...changes } }))
  return <Modal show onHide={close} centered scrollable><Modal.Header closeButton><Modal.Title>Spend tracking preferences</Modal.Title></Modal.Header><Modal.Body><Form onSubmit={(event) => { event.preventDefault(); save() }}><p className="muted">Choose the categories shown on Spend. A tracked category may have a monthly limit or no limit.</p><div className="tracking-preferences-list">{categories.map((type) => { const preference = limits[type.value] || { tracked: false, limit: null }; return <div className="tracking-preference-row" key={type.value}><Form.Check type="checkbox" id={'track-' + type.value} label={<span>{type.label} {type.emoji}</span>} checked={Boolean(preference.tracked)} onChange={(event) => updateCategory(type.value, { tracked: event.target.checked })} /><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id={'track-limit-' + type.value} inputMode="decimal" type="number" min="0" step="0.01" placeholder="No limit" value={preference.limit === null || preference.limit === undefined ? '' : preference.limit} onChange={(event) => updateCategory(type.value, { limit: event.target.value === '' ? null : event.target.value })} aria-label={type.label + ' monthly limit'} disabled={!preference.tracked} /></InputGroup></div>})}</div><Button type="submit" variant="primary" className="w-100 mt-4" disabled={busy}>{busy ? 'Saving...' : 'Save tracking preferences'}</Button></Form></Modal.Body></Modal>
}

function DashboardView({ session, protectedCheck, protectedBusy, result }) {
  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Private dashboard</p><h1>Hello World</h1><p className="muted">Your personal finance workspace starts here.</p></div></div><div className="welcome-panel"><span className="status-dot" /><div><p className="muted">Signed in as</p><strong>{session.user.email}</strong></div></div><section className="content-card protected-panel"><div><p className="eyebrow">Protected data check</p><h2>Test authenticated Supabase access</h2><p className="muted">Reads your profile and inserts a user-owned ping through Row Level Security.</p></div><Button className="primary-button" onClick={protectedCheck} disabled={protectedBusy}>{protectedBusy ? 'Checking...' : 'Run protected check'}</Button></section>{result && <pre className="result-box">{JSON.stringify(result, null, 2)}</pre>}</div>
}

function CardsView({ cards, allTransactions, bankLedger, cashbackAssignments, cardsLoading, openCard, openQuickAdd, openCashbackInfo, openAddCard }) {
  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Your wallet</p><h1>Credit cards</h1><p className="muted">Click a card to view its statement and manage transactions.</p></div><Button variant="primary" className="add-card-trigger" onClick={openAddCard}>Add card</Button></div>{cardsLoading ? <p className="loading">Loading your cards...</p> : cards.length === 0 ? <section className="empty-state"><div className="empty-icon">▣</div><h2>No cards yet</h2><p className="muted">Add your first card above.</p><Button variant="primary" className="add-card-trigger" onClick={openAddCard}>Add card</Button></section> : <div className="cards-grid">{cards.map((card) => <CreditCardView key={card.id} card={card} statementSummary={statementSummary(card, allTransactions, bankLedger)} cashbackAssignments={cashbackAssignments.filter((assignment) => assignment.card_id === card.id)} openCashbackInfo={openCashbackInfo} openQuickAdd={openQuickAdd} openCard={openCard} />)}</div>}</div>
}

function CreditCardView({ card, statementSummary, cashbackAssignments, openCashbackInfo, openQuickAdd, openCard }) {
  const clickCard = () => openCard(card)
  return <CreditCardVisual card={card} statementSummary={statementSummary} cashbackAssignments={cashbackAssignments} openCashbackInfo={openCashbackInfo} openQuickAdd={openQuickAdd} className="compact-mobile-card" onClick={clickCard} />
}

function cardDisplayName(card) { return <>{card.name}{card.card_number_last4 ? <span className="card-last-four"> · •••• {card.card_number_last4}</span> : null}</> }

function CreditCardVisual({ card, statementSummary, cashbackAssignments = [], openCashbackInfo, openQuickAdd, onClick, className = '' }) {
  const color = card.color || CARD_COLORS[0].value
  const isLight = color.toLowerCase() === '#ffffff'
  const defaultStatementMonth = card.default_statement_month?.slice(0, 7)
  const interactiveProps = onClick ? { onClick, onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') onClick() }, role: 'button', tabIndex: 0 } : {}
  return <Card className={'credit-card ' + (card.image_url ? 'has-card-art ' : '') + (statementSummary.statementCutThisMonth ? 'card-statement-cut ' : '') + className} style={{ '--card-color': color, '--card-end-color': isLight ? '#e2e8f0' : '#172033', '--card-foreground': card.image_url ? '#ffffff' : isLight ? '#172033' : '#ffffff', '--card-muted': card.image_url ? 'rgba(255,255,255,.82)' : isLight ? '#526079' : 'rgba(255,255,255,.72)' }} {...interactiveProps}><Card.Body>{card.image_url && <><img className="card-art-image" src={card.image_url} alt="" aria-hidden="true" /><div className="card-art-overlay" aria-hidden="true" /></>}<div className="card-heading-inline"><div className="card-name-block">{card.no_forex && <span className="card-fx-badge">fx</span>}<Card.Title>{cardDisplayName(card)}</Card.Title></div>{cashbackAssignments.length > 0 && <div className="card-cashback-icons" aria-label="Cashback programs">{cashbackAssignments.map((assignment) => <Button type="button" size="sm" variant="light" className="card-cashback-icon" key={assignment.id} title="View cashback details" aria-label="View cashback details" onClick={(event) => { event.stopPropagation(); openCashbackInfo?.(card) }}>{assignment.category?.emoji || '💰'}</Button>)}</div>}{openQuickAdd && <Button type="button" size="sm" variant="light" className="card-quick-add" title="Add transaction" aria-label="Add transaction" onMouseDown={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); openQuickAdd(card) }}>+</Button>}</div><div className="statement-summary"><strong className={defaultStatementMonth === formatIsoMonth(statementSummary.currentDate) ? 'card-default-statement-date' : undefined}>{formatStatementDate(statementSummary.currentDate)}{statementSummary.statementAvailable && !statementSummary.paymentPaid && statementSummary.dueDate && <span className="due-date-badge">{statementSummary.dueInDays < 0 ? 'Overdue by ' + Math.abs(statementSummary.dueInDays) + ' days' : 'Due in ' + statementSummary.dueInDays + ' days: ' + formatStatementDate(statementSummary.dueDate)}</span>}{statementSummary.unplanned && <span className="card-unplanned-badge">unplanned</span>}</strong><strong>{formatAmount(statementSummary.currentTotal)}</strong><strong className={defaultStatementMonth === formatIsoMonth(statementSummary.nextDate) ? 'card-default-statement-date' : undefined}>{formatStatementDate(statementSummary.nextDate)}</strong><strong>{formatAmount(statementSummary.nextTotal)}</strong></div><div className="compact-card-summary">{formatAmount(statementSummary.currentTotal)}</div></Card.Body></Card>
}

function orderCardsByStatementDate(cards) {
  return [...cards].sort((left, right) => {
    if (!left.statement_day && !right.statement_day) return (left.sort_order || 0) - (right.sort_order || 0)
    if (!left.statement_day) return 1
    if (!right.statement_day) return -1
    return Number(left.statement_day) - Number(right.statement_day)
  })
}

function statementSummary(card, transactions, ledger = []) {
  const now = new Date()
  const currentCalendarMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const paymentFor = (month) => ledger.find((item) => item.source_type === 'card_payment' && item.card_id === card.id && item.statement_month?.slice(0, 7) === formatIsoMonth(month))
  const isPaid = (month) => { const payment = paymentFor(month); return Boolean(payment && Number(payment.realized_amount || 0) !== 0 && Number(payment.planned_amount || 0) === 0) }
  const totalForMonth = (date) => { const month = formatIsoMonth(date); return transactions.filter((transaction) => transaction.card_id === card.id && transaction.statement_month?.slice(0, 7) === month).reduce((total, transaction) => total + Number(transaction.amount || 0), 0) }
  const currentStatementDate = statementDateForMonth(currentCalendarMonth, card.statement_day)
  const currentMonthTotal = totalForMonth(currentCalendarMonth)
  const currentCleared = currentMonthTotal === 0 || isPaid(currentCalendarMonth)
  const currentPaid = Boolean(card.statement_day && currentStatementDate <= now && currentCleared)
  const anchorMonth = currentPaid ? new Date(now.getFullYear(), now.getMonth() + 1, 1) : currentCalendarMonth
  const currentDate = statementDateForMonth(anchorMonth, card.statement_day)
  const nextMonth = new Date(anchorMonth.getFullYear(), anchorMonth.getMonth() + 1, 1)
  const nextDate = statementDateForMonth(nextMonth, card.statement_day)
  const paymentPaid = isPaid(anchorMonth)
  const currentTotal = totalForMonth(anchorMonth)
  const nextTotal = totalForMonth(nextMonth)
  const dueDate = card.due_day ? dueDateForStatement(currentDate, card.due_day) : null
  const dueInDays = dueDate ? Math.ceil((dueDate.getTime() - now.getTime()) / 86400000) : null
  const statementCutThisMonth = Boolean(card.statement_day && statementDateForMonth(currentCalendarMonth, card.statement_day) <= now)
  const overdue = Boolean(card.due_day && Number(card.due_day) < now.getDate())
  const plannedPayment = paymentFor(anchorMonth)
  const hasPlannedPayment = Boolean(plannedPayment && Number(plannedPayment.planned_amount || 0) !== 0)
  const unplanned = currentTotal !== 0 && !paymentPaid && !hasPlannedPayment
  return { currentDate, currentTotal, nextDate, nextTotal, paymentPaid, dueDate, dueInDays, overdue, statementCutThisMonth, unplanned, statementAvailable: Boolean(card.statement_day && currentDate <= now && !paymentPaid && currentTotal !== 0) }
}

function dueDateForStatement(statementDate, dueDay) {
  const day = Number(dueDay)
  let dueDate = new Date(statementDate.getFullYear(), statementDate.getMonth(), Math.min(day, new Date(statementDate.getFullYear(), statementDate.getMonth() + 1, 0).getDate()))
  if (dueDate <= statementDate) dueDate = new Date(statementDate.getFullYear(), statementDate.getMonth() + 1, Math.min(day, new Date(statementDate.getFullYear(), statementDate.getMonth() + 2, 0).getDate()))
  return dueDate
}

function statementDateForMonth(date, statementDay) {
  const day = statementDay ? Number(statementDay) : 1
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth(), Math.min(day, lastDay))
}

function statementPeriods(statementDay, now) {
  if (!statementDay) {
    const currentStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const nextStart = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    const afterNextStart = new Date(now.getFullYear(), now.getMonth() + 2, 1)
    return { currentDate: currentStart, currentStart, currentEnd: nextStart, nextDate: nextStart, nextStart, nextEnd: afterNextStart }
  }
  const requestedDay = Number(statementDay)
  const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate()
  const dateFor = (year, month) => new Date(year, month, Math.min(requestedDay, daysInMonth(year, month)))
  let currentDate = dateFor(now.getFullYear(), now.getMonth())
  if (currentDate <= now) currentDate = dateFor(now.getFullYear(), now.getMonth() + 1)
  const previousDate = dateFor(currentDate.getFullYear(), currentDate.getMonth() - 1)
  const nextDate = dateFor(currentDate.getFullYear(), currentDate.getMonth() + 1)
  return { currentDate, currentStart: previousDate, currentEnd: currentDate, nextDate, nextStart: currentDate, nextEnd: nextDate }
}

function formatStatementDate(value) { return value.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) }

function CategoryPicker({ label, value, onChange }) {
  return <div className="category-picker"><Form.Label>{label}</Form.Label><Form.Select value={value} onChange={(event) => onChange(event.target.value)}>{TRANSACTION_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label} {type.emoji}</option>)}</Form.Select></div>
}

function ColorPicker({ label, value, onChange }) {
  return <div className="color-picker"><span className="field-label">{label}</span><div className="color-options" role="radiogroup" aria-label={label}>{CARD_COLORS.map((color) => <Button type="button" key={color.value} className={value === color.value ? 'color-swatch selected' : 'color-swatch'} style={{ background: color.value }} title={color.name} aria-label={color.name} aria-checked={value === color.value} role="radio" onClick={() => onChange(color.value)}><span>{value === color.value ? '✓' : ''}</span></Button>)}</div></div>
}

function cashbackAmountForTransaction(amount, date, categoryId, assignments, categories, transactions = [], excludeTransactionId = '', cardId = '') {
  const numericAmount = Number(String(amount ?? '').replace(/[$,]/g, '').trim())
  if (!categoryId || !date || !Number.isFinite(numericAmount) || numericAmount <= 0) return 0
  const assignment = assignments.filter((item) => item.cashback_category_id === categoryId && (!item.starts_on || date >= item.starts_on) && (!item.ends_on || date <= item.ends_on)).sort((left, right) => String(right.starts_on || '').localeCompare(String(left.starts_on || '')))[0]
  const category = categories.find((item) => item.id === categoryId)
  if (!assignment || !category) return 0
  const calculated = numericAmount * Number(category.percentage || 0) / 100
  const used = transactions.filter((transaction) => transaction.id !== excludeTransactionId && (!cardId || transaction.card_id === cardId) && transaction.cashback_category_id === categoryId && (!assignment.starts_on || transaction.transaction_date >= assignment.starts_on) && (!assignment.ends_on || transaction.transaction_date <= assignment.ends_on)).reduce((sum, transaction) => sum + Number(transaction.cashback_amount || 0), 0)
  const remaining = assignment.max_cashback === null || assignment.max_cashback === undefined ? calculated : Math.max(0, Number(assignment.max_cashback) - used)
  return Math.round(Math.min(calculated, remaining) * 100) / 100
}

function CashbackFields({ cardId, date, amount, categoryId, assignments, categories, transactions, transactionId, onCategoryChange }) {
  const options = assignments.filter((assignment) => assignment.card_id === cardId && (!assignment.starts_on || date >= assignment.starts_on) && (!assignment.ends_on || date <= assignment.ends_on) && categories.some((category) => category.id === assignment.cashback_category_id))
  const cashbackAmount = cashbackAmountForTransaction(amount, date, categoryId, assignments, categories, transactions, transactionId, cardId)
  return <div className="cashback-transaction-fields"><div className="cashback-transaction-field"><Form.Label htmlFor="transaction-cashback-category">Cashback category (optional)</Form.Label><Form.Select id="transaction-cashback-category" value={options.some((assignment) => assignment.cashback_category_id === categoryId) ? categoryId : ''} onChange={(event) => onCategoryChange(event.target.value)}><option value="">No cashback</option>{options.map((assignment) => { const category = categories.find((item) => item.id === assignment.cashback_category_id); return <option value={assignment.cashback_category_id} key={assignment.id}>{category.emoji} {category.name} · {Number(category.percentage)}%</option> })}</Form.Select></div><div className="cashback-transaction-field"><Form.Label htmlFor="transaction-cashback-amount">Cashback amount</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="transaction-cashback-amount" type="text" inputMode="decimal" value={cashbackAmount.toFixed(2)} readOnly aria-readonly="true" /></InputGroup></div></div>
}

function QuickAddTransactionModal({ card, form, changeForm, save, busy, close, suggestions, cashbackCategories, cashbackAssignments, transactions }) {
  return <Modal show onHide={close} centered size="lg" dialogClassName="quick-add-transaction-dialog"><Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Quick transaction</span>{cardDisplayName(card)}</Modal.Title></Modal.Header><Modal.Body><Form className="transaction-form transaction-edit-form" onSubmit={save}><div className="transaction-edit-full"><CategoryPicker label="Category" value={form.type} onChange={(value) => changeForm({ target: { name: 'type', value } })} /></div><Form.Group className="transaction-edit-half"><Form.Label htmlFor="quick-transaction-name">Name</Form.Label><TransactionNameTypeahead id="quick-transaction-name" value={form.name} suggestions={suggestions} onChange={(value) => changeForm({ target: { name: 'name', value } })} /></Form.Group><Form.Group className="transaction-edit-half"><Form.Label htmlFor="quick-transaction-notes">Notes (optional)</Form.Label><Form.Control as="textarea" rows={2} id="quick-transaction-notes" name="notes" value={form.notes} onChange={changeForm} placeholder="Add a note" maxLength={500} /></Form.Group><div className="transaction-edit-two-column transaction-edit-date-row"><Form.Group className="transaction-single-date-field"><Form.Label htmlFor="quick-transaction-date">Date</Form.Label><SingleDatePicker id="quick-transaction-date" value={form.date} onChange={(value) => changeForm({ target: { name: 'date', value } })} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} customInput={<Form.Control readOnly />} required /></Form.Group><Form.Group><Form.Label htmlFor="quick-transaction-amount">Dollar value</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="quick-transaction-amount" name="amount" type="number" step="0.01" value={form.amount} onChange={changeForm} required /></InputGroup></Form.Group></div><div className="transaction-edit-two-column"><Form.Group><Form.Label htmlFor="quick-statement-month">Statement month</Form.Label><DatePicker id="quick-statement-month" selected={parseMonth(form.statementMonth)} onChange={(date) => changeForm({ target: { name: 'statementMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} required /></Form.Group><Form.Group><Form.Label htmlFor="quick-cashflow-month">Cashflow month</Form.Label><DatePicker id="quick-cashflow-month" selected={parseMonth(form.cashflowMonth)} onChange={(date) => changeForm({ target: { name: 'cashflowMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} isClearable /></Form.Group></div><div className="transaction-edit-full"><CashbackFields cardId={card.id} date={form.date} amount={form.amount} categoryId={form.cashbackCategoryId} assignments={cashbackAssignments} categories={cashbackCategories} transactions={transactions} onCategoryChange={(value) => changeForm({ target: { name: 'cashbackCategoryId', value } })} /></div><label className="native-recurring-check transaction-edit-full transaction-form-recurring"><input type="checkbox" id="quick-transaction-recurring" name="recurring" checked={form.recurring} onChange={changeForm} /> <span>Recurring transaction</span></label><div className="edit-actions transaction-edit-full"><Button type="button" variant="outline-secondary" onClick={close}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving...' : 'Add transaction'}</Button></div></Form></Modal.Body></Modal>
}

function CardDetailModal({ card, statementSummary, bankAccounts, refreshTransactions, bankLedger, cashbackCategories, cashbackAssignments, openCashbackInfo, planCardPayment, paymentBusy, copyRecurringTransactions, recurringCopyBusy, selectedCardDefaultStatementMonth, setSelectedCardDefaultStatementMonth, saveDefaultStatementMonth, defaultMonthBusy, statementMonthFilter, setStatementMonthFilter, openPreferences, openCashbackConfig, closeCard, transactions, transactionsLoading, transactionForm, changeTransaction, addTransaction, transactionBusy, transactionSuggestions, openEditTransaction, deleteTransaction }) {
  const shiftDefaultStatementMonth = (offset) => { const date = parseMonth(selectedCardDefaultStatementMonth); date.setMonth(date.getMonth() + offset); setSelectedCardDefaultStatementMonth(formatIsoMonth(date)) }
  return <Modal show onHide={closeCard} centered size="xl" dialogClassName="transaction-modal-dialog" scrollable>
    <Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Card workspace</span>{cardDisplayName(card)}</Modal.Title></Modal.Header>
    <Modal.Body><div className="detail-columns transaction-workspace">
        <div className="card-preferences-column"><CreditCardVisual card={card} statementSummary={statementSummary} cashbackAssignments={cashbackAssignments} openCashbackInfo={openCashbackInfo} className="card-modal-preview" /><Button type="button" variant="outline-primary" onClick={openPreferences}>Edit card preferences</Button><Button type="button" variant="outline-primary" onClick={() => openCashbackConfig(card)}>Configure cashback</Button><Form.Label className="mt-2" htmlFor="default-statement-month">Current statement month</Form.Label><div className="current-statement-month-picker"><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Previous month" aria-label="Previous month" onClick={() => shiftDefaultStatementMonth(-1)}>‹</Button><DatePicker id="default-statement-month" selected={parseMonth(selectedCardDefaultStatementMonth)} onChange={(date) => { if (date) setSelectedCardDefaultStatementMonth(formatIsoMonth(date)) }} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} /><Button type="button" variant="outline-secondary" className="plan-month-arrow" title="Next month" aria-label="Next month" onClick={() => shiftDefaultStatementMonth(1)}>›</Button></div><Button type="button" variant="secondary" className="align-self-start" onClick={saveDefaultStatementMonth} disabled={defaultMonthBusy}>{defaultMonthBusy ? 'Saving...' : 'Save current month'}</Button><CardPaymentPlanner card={card} transactions={transactions} bankAccounts={bankAccounts} bankLedger={bankLedger} statementMonth={statementMonthFilter} planCardPayment={planCardPayment} paymentBusy={paymentBusy}  /></div>
        <div className="transaction-form-column"><div className="detail-section"><p className="eyebrow">New transaction</p><h3>Add a transaction</h3><Form className="transaction-form" onSubmit={addTransaction}><CategoryPicker label="Category" value={transactionForm.type} onChange={(value) => changeTransaction({ target: { name: 'type', value } })} /><Form.Label htmlFor="transaction-name">Name</Form.Label><TransactionNameTypeahead id="transaction-name" value={transactionForm.name} suggestions={transactionSuggestions} onChange={(value) => changeTransaction({ target: { name: 'name', value } })} /><Form.Label htmlFor="transaction-notes">Notes (optional)</Form.Label><Form.Control as="textarea" rows={2} id="transaction-notes" name="notes" value={transactionForm.notes} onChange={changeTransaction} placeholder="Add a note" maxLength={500} /><div className="transaction-two-column"><div><Form.Label htmlFor="transaction-date">Date</Form.Label><SingleDatePicker id="transaction-date" value={transactionForm.date} onChange={(value) => changeTransaction({ target: { name: 'date', value } })} onChangeRaw={(event) => { const parsed = parseUserDate(event?.target?.value || ''); if (parsed) changeTransaction({ target: { name: 'date', value: formatIsoDate(parsed) } }) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="M/D or M/D/YYYY" customInput={<Form.Control readOnly />} required /></div><div><Form.Label htmlFor="transaction-amount">Dollar value</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="transaction-amount" name="amount" type="number" step="0.01" value={transactionForm.amount} onChange={changeTransaction} placeholder="0.00" required /></InputGroup></div></div><div className="transaction-two-column"><div><Form.Label htmlFor="statement-month">Statement month</Form.Label><DatePicker id="statement-month" selected={parseMonth(transactionForm.statementMonth)} onChange={(date) => changeTransaction({ target: { name: 'statementMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} required /><Form.Label htmlFor="cashflow-month">Cashflow month (optional)</Form.Label><DatePicker id="cashflow-month" selected={parseMonth(transactionForm.cashflowMonth)} onChange={(date) => changeTransaction({ target: { name: 'cashflowMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} isClearable /></div></div><CashbackFields cardId={card.id} date={transactionForm.date} amount={transactionForm.amount} categoryId={transactionForm.cashbackCategoryId} assignments={cashbackAssignments} categories={cashbackCategories} transactions={transactions} onCategoryChange={(value) => changeTransaction({ target: { name: 'cashbackCategoryId', value } })} /><label className="native-recurring-check transaction-form-recurring"><input type="checkbox" id="transaction-recurring" name="recurring" checked={transactionForm.recurring} onChange={changeTransaction} /> <span>Recurring transaction</span></label><Button type="submit" variant="primary" disabled={transactionBusy}>{transactionBusy ? 'Saving...' : 'Add transaction'}</Button></Form></div></div>
        <div className="transaction-history recent-transactions-panel statement-transactions-panel"><StatementTransactions card={card} transactions={transactions} statementMonth={statementMonthFilter} setStatementMonth={setStatementMonthFilter} copyRecurringTransactions={copyRecurringTransactions} recurringCopyBusy={recurringCopyBusy} refreshTransactions={refreshTransactions} openEditTransaction={openEditTransaction} deleteTransaction={deleteTransaction} transactionsLoading={transactionsLoading} /></div>
      </div></Modal.Body>
  </Modal>
}


function CardPaymentPlanner({ card, transactions, bankAccounts, bankLedger, statementMonth, planCardPayment, paymentBusy }) {
  const statementTransactions = transactions.filter((transaction) => transaction.statement_month?.slice(0, 7) === statementMonth)
  const statementTotal = statementTransactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
  const statementCashbackTotal = statementTransactions.reduce((sum, transaction) => sum + Number(transaction.cashback_amount || 0), 0)
  const existingPayment = bankLedger.find((item) => item.source_type === 'card_payment' && item.card_id === card.id && item.statement_month?.slice(0, 7) === statementMonth)
  const [paymentAccountId, setPaymentAccountId] = useState(existingPayment?.account_id || '')
  useEffect(() => { setPaymentAccountId(existingPayment?.account_id || '') }, [existingPayment?.id, existingPayment?.account_id, statementMonth])
  return <div className="card-payment-planner"><div><strong>Planned card payment</strong><small>Payment amount follows every transaction in this statement month.</small></div><div className="card-payment-controls"><Form.Select value={paymentAccountId} onChange={(event) => setPaymentAccountId(event.target.value)} aria-label="Payment bank account"><option value="">Choose bank account</option>{bankAccounts.map((account) => { const balances = accountBalances(account, bankLedger.filter((item) => item.account_id === account.id)); return <option value={account.id} key={account.id}>{account.name} · Current {formatAccountAmount(account.currency, balances.current)} · Predicted {formatAccountAmount(account.currency, balances.predicted)}</option> })}</Form.Select><Button variant="primary" disabled={!paymentAccountId || paymentBusy} onClick={() => planCardPayment({ cardId: card.id, cardName: card.name, statementMonth, statementDay: card.statement_day, accountId: paymentAccountId, amount: statementTotal })}>{paymentBusy ? 'Saving...' : existingPayment ? 'Update payment' : 'Plan payment'}</Button></div>{existingPayment && <small className="text-muted">Currently planned from {bankAccounts.find((account) => account.id === existingPayment.account_id)?.name || 'another account'}.</small>}</div>
}

function StatementTransactions({ card, transactions, refreshTransactions, statementMonth, setStatementMonth, copyRecurringTransactions, recurringCopyBusy, openEditTransaction, deleteTransaction, transactionsLoading }) {
  const periods = statementPeriods(card.statement_day, new Date())
  const months = [...new Set([formatIsoMonth(periods.currentDate), formatIsoMonth(periods.nextDate), ...transactions.map((transaction) => transaction.statement_month?.slice(0, 7)).filter(Boolean)])].sort()
  const statementMonthIndex = months.indexOf(statementMonth)
  const shiftStatementMonth = (offset) => { const nextMonth = months[statementMonthIndex + offset]; if (nextMonth) setStatementMonth(nextMonth) }
  const [filters, setFilters] = useState({ name: '', amount: '', dateFrom: '', dateTo: '', category: '' })
  const updateFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }))
  const query = filters.name.trim().toLowerCase()
  const statementTransactions = transactions.filter((transaction) => transaction.statement_month?.slice(0, 7) === statementMonth)
  const filtered = statementTransactions.filter((transaction) => { const amountText = String(transaction.amount); const date = transaction.transaction_date; const nameMatches = !query || transaction.name.toLowerCase().includes(query); const amountMatches = !filters.amount || amountText.includes(filters.amount.trim()); const fromMatches = !filters.dateFrom || date >= filters.dateFrom; const toMatches = !filters.dateTo || date <= filters.dateTo; const categoryMatches = !filters.category || transaction.type === filters.category; return nameMatches && amountMatches && fromMatches && toMatches && categoryMatches })
  const statementTotal = statementTransactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
  const statementCashbackTotal = statementTransactions.reduce((sum, transaction) => sum + Number(transaction.cashback_amount || 0), 0)
  return <div className="statement-view"><div className="statement-controls card-transaction-filters"><div className="statement-month-picker"><Button type="button" size="sm" variant="outline-secondary" title="Previous statement month" aria-label="Previous statement month" disabled={statementMonthIndex <= 0} onClick={() => shiftStatementMonth(-1)}>‹</Button><Form.Select value={statementMonth} onChange={(event) => setStatementMonth(event.target.value)} aria-label="Statement month">{months.map((month) => <option value={month} key={month}>{formatMonth(month + '-01')}</option>)}</Form.Select><Button type="button" size="sm" variant="outline-secondary" title="Next statement month" aria-label="Next statement month" disabled={statementMonthIndex < 0 || statementMonthIndex >= months.length - 1} onClick={() => shiftStatementMonth(1)}>›</Button></div><Form.Control value={filters.name} onChange={(event) => updateFilter('name', event.target.value)} placeholder="Search name" aria-label="Search transaction name" /><Form.Control type="number" inputMode="decimal" step="0.01" value={filters.amount} onChange={(event) => updateFilter('amount', event.target.value)} placeholder="Filter amount" aria-label="Filter transaction amount" /><DatePicker selectsRange startDate={parseDate(filters.dateFrom)} endDate={parseDate(filters.dateTo)} onChange={(dates) => { const [start, end] = dates; setFilters((current) => ({ ...current, dateFrom: formatIsoDate(start), dateTo: formatIsoDate(end) })) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="Any date range" isClearable customInput={<Form.Control readOnly />} /><Form.Select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)} aria-label="Filter transaction category"><option value="">All categories</option>{TRANSACTION_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label} {type.emoji}</option>)}</Form.Select><Button type="button" variant="outline-secondary" title="Refresh transactions" aria-label="Refresh transactions" onClick={refreshTransactions}>↻</Button></div><div className="statement-total"><div><span>{formatMonth(statementMonth + '-01')}</span><div className="statement-total-values"><strong>{formatAmount(statementTotal)}</strong><span className="statement-cashback-total">Cashback {formatAmount(statementCashbackTotal)}</span></div></div><small>{filtered.length} visible / {statementTransactions.length} total</small></div>{transactionsLoading ? <p className="muted">Loading transactions...</p> : filtered.length === 0 ? <div className="empty-state compact"><div className="empty-icon">↔</div><p className="muted">No transactions match these filters.</p></div> : <div className="transaction-list statement-transaction-list">{filtered.map((transaction) => <div className="transaction-row" key={transaction.id}><span className="transaction-emoji">{transactionType(transaction.type).emoji}</span><div className="transaction-meta"><strong>{transaction.name}{transaction.notes && <em className="entry-note"> · {transaction.notes}</em>}</strong><small>{transactionType(transaction.type).label} · {formatDate(transaction.transaction_date)}{Number(transaction.cashback_amount || 0) > 0 ? ' · Cashback ' + formatPlainAmount(transaction.cashback_amount) : ''}</small></div><strong className="transaction-amount">{formatAmount(transaction.amount)}</strong><div className="transaction-row-actions"><Button type="button" size="sm" variant="outline-primary" onClick={() => openEditTransaction(transaction)}>Edit</Button><Button type="button" size="sm" variant="outline-danger" onClick={() => deleteTransaction(transaction)}>Delete</Button></div></div>)}</div>}<div className="card-statement-actions"><Button type="button" variant="outline-primary" disabled={recurringCopyBusy} onClick={() => copyRecurringTransactions({ cardId: card.id, statementMonth })}>{recurringCopyBusy ? 'Copying...' : 'Copy recurring to next statement'}</Button></div></div>
}

function AddCardModal({ cardName, setCardName, cardColor, setCardColor, cardDefaultCategory, cardNoForex, setCardNoForex, cardDueDay, setCardDueDay, setCardDefaultCategory, cardStatementDay, setCardStatementDay, cardBusy, addCard, close }) {
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title>Add credit card</Modal.Title></Modal.Header><Modal.Body><Form className="add-card-modal-form" onSubmit={addCard}><Form.Group className="mb-3"><Form.Label htmlFor="card-name">Card name</Form.Label><Form.Control id="card-name" value={cardName} onChange={(event) => setCardName(event.target.value)} placeholder="e.g. Everyday Rewards" maxLength={80} required /></Form.Group><ColorPicker label="Card color" value={cardColor} onChange={setCardColor} /><CategoryPicker label="Default category" value={cardDefaultCategory} onChange={setCardDefaultCategory} /><Form.Check className="mt-3" type="checkbox" id="card-no-forex" label="No forex charges" checked={cardNoForex} onChange={(event) => setCardNoForex(event.target.checked)} /><div className="statement-day-field mt-3"><Form.Label htmlFor="card-statement-day">Statement date (optional)</Form.Label><Form.Control id="card-statement-day" type="number" min="1" max="31" value={cardStatementDay} onChange={(event) => setCardStatementDay(event.target.value)} placeholder="Day 1–31" /><Form.Label className="mt-3" htmlFor="card-due-day">Due date (optional)</Form.Label><Form.Control id="card-due-day" type="number" min="1" max="31" value={cardDueDay} onChange={(event) => setCardDueDay(event.target.value)} placeholder="Day 1–31" /></div><Button type="submit" variant="primary" className="w-100 mt-4" disabled={cardBusy}>{cardBusy ? 'Adding...' : 'Add card'}</Button></Form></Modal.Body></Modal>
}

function CardCashbackConfigModal({ card, categories, assignments, save, createCategory, close }) {
  const [rows, setRows] = useState(() => assignments.map((assignment) => ({ id: assignment.id, cashbackCategoryId: assignment.cashback_category_id, startsOn: assignment.starts_on || '', endsOn: assignment.ends_on || '', maxCashback: assignment.max_cashback === null || assignment.max_cashback === undefined ? '' : String(assignment.max_cashback) })))
  const [createOpen, setCreateOpen] = useState(false)
  const updateRow = (index, name, value) => setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [name]: value } : row))
  const addRow = () => setRows((current) => [...current, { id: '', cashbackCategoryId: categories[0]?.id || '', startsOn: '', endsOn: '', maxCashback: '' }])
  return <Modal show onHide={close} centered size="lg" scrollable><Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Card cashback</span>Configure cashback for {cardDisplayName(card)}</Modal.Title></Modal.Header><Modal.Body><p className="muted">Assign one or more cashback programs. Leave both dates blank for an indefinite assignment and leave the maximum blank for no cap.</p><Button type="button" variant="outline-secondary" className="cashback-create-trigger" onClick={() => setCreateOpen(true)}>Create</Button><div className="cashback-assignment-list">{rows.length === 0 ? <p className="muted">No cashback categories assigned.</p> : rows.map((row, index) => <div className="cashback-assignment-row" key={row.id || 'new-' + index}><Form.Select value={row.cashbackCategoryId} onChange={(event) => updateRow(index, 'cashbackCategoryId', event.target.value)} aria-label="Cashback category">{categories.map((category) => <option value={category.id} key={category.id}>{category.emoji} {category.name} · {Number(category.percentage)}%</option>)}</Form.Select><SingleDatePicker value={row.startsOn} onChange={(value) => updateRow(index, 'startsOn', value)} dateFormat="MMM d, yyyy" placeholderText="Start date" isClearable withPortal customInput={<Form.Control readOnly aria-label="Cashback start date" />} /><SingleDatePicker value={row.endsOn} onChange={(value) => updateRow(index, 'endsOn', value)} dateFormat="MMM d, yyyy" placeholderText="End date" isClearable withPortal customInput={<Form.Control readOnly aria-label="Cashback end date" />} /><InputGroup><Form.Control type="number" min="0" step="0.01" value={row.maxCashback} onChange={(event) => updateRow(index, 'maxCashback', event.target.value)} placeholder="No max" aria-label="Maximum cashback" /><InputGroup.Text>$ max</InputGroup.Text></InputGroup><Button type="button" size="sm" variant="outline-danger" onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}>Remove</Button></div>)}</div><Button type="button" variant="outline-primary" className="cashback-add-trigger" onClick={addRow} disabled={!categories.length}>Add</Button><div className="cashback-assignment-actions"><Button type="button" variant="primary" onClick={() => save(card, rows)} disabled={!categories.length}>Save</Button></div><CashbackCategoryCreateModal show={createOpen} createCategory={createCategory} addCategory={(category) => { setRows((current) => [...current, { id: '', cashbackCategoryId: category.id, startsOn: '', endsOn: '', maxCashback: '' }]); setCreateOpen(false) }} close={() => setCreateOpen(false)} /></Modal.Body></Modal>
}

function CashbackCategoryCreateModal({ show, createCategory, addCategory, close }) {
  const [form, setForm] = useState({ name: '', emoji: '💰', percentage: '' })
  const update = ({ target }) => setForm((current) => ({ ...current, [target.name]: target.value }))
  const submit = async (event, shouldAdd) => { event.preventDefault(); const created = await createCategory(form); if (created) { setForm({ name: '', emoji: '💰', percentage: '' }); if (shouldAdd) addCategory(created); else close() } }
  return <Modal show={show} onHide={close} centered size="sm"><Modal.Header closeButton><Modal.Title>Create cashback category</Modal.Title></Modal.Header><Modal.Body><Form className="cashback-category-create-form" onSubmit={(event) => submit(event, false)}><Form.Group><Form.Label htmlFor="create-cashback-emoji">Emoji</Form.Label><Form.Control id="create-cashback-emoji" name="emoji" value={form.emoji} onChange={update} maxLength={8} required /></Form.Group><Form.Group><Form.Label htmlFor="create-cashback-name">Name</Form.Label><Form.Control id="create-cashback-name" name="name" value={form.name} onChange={update} maxLength={80} placeholder="e.g. Dining rewards" required /></Form.Group><Form.Group><Form.Label htmlFor="create-cashback-percentage">Percentage</Form.Label><InputGroup><Form.Control id="create-cashback-percentage" name="percentage" type="number" min="0" max="100" step="0.01" value={form.percentage} onChange={update} placeholder="5" required /><InputGroup.Text>%</InputGroup.Text></InputGroup></Form.Group><div className="cashback-category-create-actions"><Button type="submit" variant="outline-primary">Create</Button><Button type="button" variant="primary" onClick={(event) => submit(event, true)}>Add</Button></div></Form></Modal.Body></Modal>
}

function CardCashbackInfoModal({ card, assignments, transactions, close }) {
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Cashback programs</span>{cardDisplayName(card)}</Modal.Title></Modal.Header><Modal.Body>{assignments.length === 0 ? <p className="muted">No cashback programs assigned.</p> : <div className="cashback-info-list">{assignments.map((assignment) => { const category = assignment.category; return <div className="cashback-info-row" key={assignment.id}><span className="cashback-info-emoji">{category?.emoji || '💰'}</span><div><strong>{category?.name || 'Cashback category'}</strong><small>{Number(category?.percentage || 0)}% cashback · {assignment.starts_on ? formatDate(assignment.starts_on) : 'Any date'} – {assignment.ends_on ? formatDate(assignment.ends_on) : 'Indefinite'}{assignment.max_cashback === null || assignment.max_cashback === undefined ? ' · No maximum' : ' · Maximum ' + formatPlainAmount(assignment.max_cashback)}</small>{assignment.max_cashback !== null && assignment.max_cashback !== undefined && (() => { const earned = transactions.filter((transaction) => transaction.card_id === card.id && transaction.cashback_category_id === assignment.cashback_category_id && (!assignment.starts_on || transaction.transaction_date >= assignment.starts_on) && (!assignment.ends_on || transaction.transaction_date <= assignment.ends_on)).reduce((sum, transaction) => sum + Number(transaction.cashback_amount || 0), 0); const maximum = Number(assignment.max_cashback || 0); const percent = maximum > 0 ? Math.min(100, Math.round((earned / maximum) * 100)) : earned > 0 ? 100 : 0; return <div className="cashback-info-progress"><div><span>Earned {formatPlainAmount(earned)} of {formatPlainAmount(maximum)}</span><strong>{percent}%</strong></div><ProgressBar now={percent} variant={percent >= 100 ? 'success' : 'info'} /></div> })()}</div></div>})}</div>}</Modal.Body></Modal>
}

function CardPreferencesModal({ card, selectedCardColor, setSelectedCardColor, selectedCardDueDay, setSelectedCardDueDay, selectedCardNoForex, setSelectedCardNoForex, selectedCardImageUrl, setSelectedCardImageUrl, selectedCardName, setSelectedCardName, selectedCardNumberLast4, setSelectedCardNumberLast4, selectedCardDefaultCategory, setSelectedCardDefaultCategory, selectedCardStatementDay, setSelectedCardStatementDay, saveCardColor, colorBusy, openCashbackConfig, close }) {
  const requestDelete = () => window.dispatchEvent(new CustomEvent('budget-nerd-delete-card', { detail: card }))
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Card preferences</span>{cardDisplayName(card)}</Modal.Title></Modal.Header><Modal.Body><div className="detail-preview mb-4" style={{ '--card-color': selectedCardColor }}><div className="card-chip" /><span>{cardDisplayName(card)}</span><div className="card-placeholder">••••  ••••  ••••  ••••</div></div><Form><ColorPicker label="Card color" value={selectedCardColor} onChange={setSelectedCardColor} /><CategoryPicker label="Default transaction category" value={selectedCardDefaultCategory} onChange={setSelectedCardDefaultCategory} /><Form.Check className="mt-3" type="checkbox" id="selected-card-no-forex" label="No forex charges" checked={selectedCardNoForex} onChange={(event) => setSelectedCardNoForex(event.target.checked)} /><Form.Group><Form.Label htmlFor="selected-card-name">Card name</Form.Label><Form.Control id="selected-card-name" value={selectedCardName} onChange={(event) => setSelectedCardName(event.target.value)} maxLength={80} required /></Form.Group><Form.Group className="mt-3"><Form.Label htmlFor="selected-card-number-last4">Card number (last 4 digits, optional)</Form.Label><Form.Control id="selected-card-number-last4" value={selectedCardNumberLast4} onChange={(event) => setSelectedCardNumberLast4(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="1234" /></Form.Group><Form.Group className="mt-3"><Form.Label htmlFor="selected-card-image-url">Card image URL (optional)</Form.Label><Form.Control id="selected-card-image-url" type="url" value={selectedCardImageUrl} onChange={(event) => setSelectedCardImageUrl(event.target.value)} placeholder="https://..." /></Form.Group><div className="statement-day-field mt-3"><Form.Label htmlFor="selected-card-statement-day">Statement date (optional)</Form.Label><Form.Control id="selected-card-statement-day" type="number" min="1" max="31" value={selectedCardStatementDay} onChange={(event) => setSelectedCardStatementDay(event.target.value)} placeholder="Day 1–31" /><Form.Label className="mt-3" htmlFor="selected-card-due-day">Due date (optional)</Form.Label><Form.Control id="selected-card-due-day" type="number" min="1" max="31" value={selectedCardDueDay} onChange={(event) => setSelectedCardDueDay(event.target.value)} placeholder="Day 1–31" /></div><Button type="button" variant="primary" className="w-100 mt-4" onClick={saveCardColor} disabled={colorBusy}>{colorBusy ? 'Saving...' : 'Save preferences'}</Button><Button type="button" variant="outline-primary" className="w-100 mt-2" onClick={() => openCashbackConfig(card)}>Configure cashback</Button><Button type="button" variant="outline-danger" className="w-100 mt-2" onClick={requestDelete}>Delete card</Button></Form></Modal.Body></Modal>
}

function TransactionsView({ transactions, cards, loading, filters, setFilters, onSearch, openEditTransaction, deleteTransaction, bulkUpdateTransactions, bulkDeleteTransactions }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkOpen, setBulkOpen] = useState(false)
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [bulkForm, setBulkForm] = useState({ date: '', statementMonth: '', cashflowMonth: '', category: '', clearCashflow: false })
  const cardNames = new Map(cards.map((card) => [card.id, card.name]))
  useEffect(() => setSelectedIds((current) => current.filter((id) => transactions.some((transaction) => transaction.id === id))), [transactions])
  const updateFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }))
  const clearFilters = () => { setFilters(blankActivityFilters); onSearch(blankActivityFilters) }
  const hasFilters = Object.values(filters).some(Boolean)
  const matchTotal = transactions.reduce((total, transaction) => total + Number(transaction.amount || 0), 0)
  const allSelected = transactions.length > 0 && selectedIds.length === transactions.length
  const toggleSelected = (id) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  const toggleAll = () => setSelectedIds(allSelected ? [] : transactions.map((transaction) => transaction.id))
  const submitBulkDelete = async () => {
    if (!selectedIds.length || !window.confirm('Delete ' + selectedIds.length + ' selected transaction' + (selectedIds.length === 1 ? '' : 's') + '? This cannot be undone.')) return
    const deleted = await bulkDeleteTransactions(selectedIds)
    if (deleted) { setSelectedIds([]); setBulkForm({ date: '', statementMonth: '', cashflowMonth: '', category: '', clearCashflow: false }) }
  }
  const submitBulk = async (event) => {
    event.preventDefault()
    const changes = {}
    if (bulkForm.date) changes.transaction_date = bulkForm.date
    if (bulkForm.statementMonth) changes.statement_month = bulkForm.statementMonth + '-01'
    if (bulkForm.category) changes.type = bulkForm.category
    if (bulkForm.clearCashflow) changes.cashflow_month = null
    else if (bulkForm.cashflowMonth) changes.cashflow_month = bulkForm.cashflowMonth + '-01'
    if (!Object.keys(changes).length) return
    const updated = await bulkUpdateTransactions(selectedIds, changes)
    if (updated) { setBulkOpen(false); setSelectedIds([]); setBulkForm({ date: '', statementMonth: '', cashflowMonth: '', category: '', clearCashflow: false }) }
  }
  const secondaryFilterCount = [filters.amountSign, filters.dateFrom, filters.dateTo, filters.statementMonth, filters.cashflowMonth, filters.cardId, filters.category].filter(Boolean).length
  return <div className="view-stack"><div className="page-heading"><div><p className="eyebrow">Activity</p><h1>Transactions</h1><p className="muted">Search and edit matching transactions.</p></div></div><section className="content-card transactions-page"><Form className="activity-filters" onSubmit={(event) => { event.preventDefault(); setSelectedIds([]); onSearch(filters) }}><div className="activity-filter-primary"><Form.Group><Form.Label htmlFor="activity-description">Description</Form.Label><Form.Control id="activity-description" value={filters.description} onChange={(event) => updateFilter('description', event.target.value)} placeholder="Search description" /></Form.Group><Form.Group><Form.Label htmlFor="activity-notes">Notes</Form.Label><Form.Control id="activity-notes" value={filters.notes} onChange={(event) => updateFilter('notes', event.target.value)} placeholder="Search notes" /></Form.Group><Form.Group><Form.Label htmlFor="activity-amount">Amount</Form.Label><Form.Control id="activity-amount" type="number" step="0.01" value={filters.amount} onChange={(event) => updateFilter('amount', event.target.value)} placeholder="Exact amount" /></Form.Group><div className="activity-filter-actions"><Button type="submit" variant="primary">Search</Button><Button type="button" variant="outline-secondary" onClick={clearFilters}>Clear</Button></div></div><div className="activity-filter-secondary"><Button type="button" variant="outline-secondary" className="activity-filter-toggle" onClick={() => setFilterPanelOpen((current) => !current)} aria-expanded={filterPanelOpen} aria-controls="activity-secondary-filters">More filters{secondaryFilterCount ? ' · ' + secondaryFilterCount : ''}<span aria-hidden="true">{filterPanelOpen ? '⌃' : '⌄'}</span></Button>{filterPanelOpen && <div id="activity-secondary-filters" className="activity-filter-secondary-fields"><Form.Group><Form.Label htmlFor="activity-amount-sign">Amount sign</Form.Label><Form.Select id="activity-amount-sign" value={filters.amountSign} onChange={(event) => updateFilter('amountSign', event.target.value)}><option value="">All amounts</option><option value="positive">Positive</option><option value="negative">Negative</option></Form.Select></Form.Group><Form.Group><Form.Label htmlFor="activity-date-range">Date range</Form.Label><DatePicker id="activity-date-range" selectsRange startDate={parseDate(filters.dateFrom)} endDate={parseDate(filters.dateTo)} onChange={(dates) => { const [start, end] = dates; setFilters((current) => ({ ...current, dateFrom: formatIsoDate(start), dateTo: formatIsoDate(end) })) }} onChangeRaw={(event) => { const parsed = parseUserDate(event?.target?.value || ''); if (parsed) setFilters((current) => current.dateFrom ? { ...current, dateTo: formatIsoDate(parsed) } : { ...current, dateFrom: formatIsoDate(parsed) }) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="Any date range" isClearable customInput={<Form.Control readOnly />} /></Form.Group><Form.Group><Form.Label htmlFor="activity-statement-month">Statement month</Form.Label><DatePicker id="activity-statement-month" selected={parseMonth(filters.statementMonth)} onChange={(date) => updateFilter('statementMonth', formatIsoMonth(date))} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" placeholderText="Any month" isClearable customInput={<Form.Control readOnly />} /></Form.Group><Form.Group><Form.Label htmlFor="activity-cashflow-month">Cashflow month</Form.Label><DatePicker id="activity-cashflow-month" selected={parseMonth(filters.cashflowMonth)} onChange={(date) => updateFilter('cashflowMonth', formatIsoMonth(date))} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" placeholderText="Any month" isClearable customInput={<Form.Control readOnly className="month-picker-control" />} /></Form.Group><Form.Group><Form.Label htmlFor="activity-card">Card</Form.Label><Form.Select id="activity-card" value={filters.cardId} onChange={(event) => updateFilter('cardId', event.target.value)}><option value="">All cards</option>{cards.map((card) => <option value={card.id} key={card.id}>{card.name}</option>)}</Form.Select></Form.Group><Form.Group><Form.Label htmlFor="activity-category">Category</Form.Label><Form.Select id="activity-category" value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}><option value="">All categories</option>{TRANSACTION_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label} {type.emoji}</option>)}</Form.Select></Form.Group></div>}</div></Form><div className="history-heading activity-results-heading"><div className="d-flex align-items-center gap-2"><Form.Check type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all visible transactions" /><h3>{hasFilters ? 'Matching transactions' : 'Recent transactions'}</h3></div><span>{transactions.length}</span></div>{hasFilters && <div className="activity-filter-total"><span>Filtered total</span><strong>{formatAmount(matchTotal)}</strong></div>}{selectedIds.length > 0 && <div className="bulk-action-bar"><span>{selectedIds.length} selected</span><Button size="sm" variant="primary" onClick={() => setBulkOpen(true)}>Bulk edit</Button><Button size="sm" variant="outline-danger" onClick={submitBulkDelete}>Delete selected</Button><Button size="sm" variant="outline-secondary" onClick={() => setSelectedIds([])}>Clear selection</Button></div>}{loading ? <p className="muted">Loading transactions...</p> : transactions.length === 0 ? <div className="empty-state compact"><div className="empty-icon">↔</div><h2>No matching transactions</h2><p className="muted">Try changing the filters or add a transaction from a card workspace.</p></div> : <div className="transaction-table-wrap"><Table responsive hover size="sm" className="transaction-table"><thead><tr><th><span className="visually-hidden">Select</span></th><th>Date</th><th>Description</th><th>Notes</th><th>Card</th><th>Category</th><th>Statement</th><th>Cashflow</th><th className="text-end">Amount</th><th className="text-end">Cashback</th><th>Actions</th></tr></thead><tbody>{transactions.map((transaction) => <tr key={transaction.id}><td><Form.Check type="checkbox" checked={selectedIds.includes(transaction.id)} onChange={() => toggleSelected(transaction.id)} aria-label={'Select ' + transaction.name} /></td><td>{formatDate(transaction.transaction_date)}</td><td>{transaction.name}</td><td>{transaction.notes || '—'}</td><td>{cardNames.get(transaction.card_id) || 'Unknown card'}</td><td>{transactionType(transaction.type).label} {transactionType(transaction.type).emoji}</td><td>{formatMonth(transaction.statement_month)}</td><td>{transaction.cashflow_month ? formatMonth(transaction.cashflow_month) : '—'}</td><td className="text-end">{formatAmount(transaction.amount)}</td><td className="text-end">{Number(transaction.cashback_amount || 0) > 0 ? formatAmount(transaction.cashback_amount) : null}</td><td className="transaction-table-actions"><Button type="button" size="sm" variant="outline-primary" onClick={() => openEditTransaction(transaction)}>Edit</Button><Button type="button" size="sm" variant="outline-danger" onClick={() => deleteTransaction(transaction)}>Delete</Button></td></tr>)}</tbody></Table></div>}{bulkOpen && <BulkEditTransactionsModal form={bulkForm} setForm={setBulkForm} count={selectedIds.length} save={submitBulk} close={() => setBulkOpen(false)} />}</section></div>
}


function BulkEditTransactionsModal({ form, setForm, count, save, close }) {
  const update = (name, value) => setForm((current) => ({ ...current, [name]: value }))
  return <Modal show onHide={close} centered><Modal.Header closeButton><Modal.Title>Bulk edit transactions</Modal.Title></Modal.Header><Modal.Body><Form onSubmit={save}><p className="muted">Update {count} selected transaction{count === 1 ? '' : 's'}. Leave fields blank to keep their existing values.</p><Form.Group className="mb-3"><Form.Label>Date</Form.Label><SingleDatePicker value={form.date} onChange={(value) => update('date', value)} dateFormat="MMM d, yyyy" placeholderText="Keep existing date" isClearable customInput={<Form.Control readOnly />} /></Form.Group><Form.Group className="mb-3"><Form.Label>Statement month</Form.Label><DatePicker selected={parseMonth(form.statementMonth)} onChange={(date) => update('statementMonth', formatIsoMonth(date))} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" placeholderText="Keep existing month" isClearable customInput={<Form.Control readOnly className="month-picker-control" />} /></Form.Group><Form.Group className="mb-3"><Form.Label>Category</Form.Label><Form.Select value={form.category} onChange={(event) => update('category', event.target.value)} aria-label="Bulk transaction category"><option value="">Keep existing category</option>{TRANSACTION_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label} {type.emoji}</option>)}</Form.Select></Form.Group><Form.Group className="mb-3"><Form.Label>Cashflow month</Form.Label><DatePicker selected={parseMonth(form.cashflowMonth)} onChange={(date) => update('cashflowMonth', formatIsoMonth(date))} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" placeholderText="Keep existing month" isClearable customInput={<Form.Control readOnly className="month-picker-control" />} /></Form.Group><Form.Check className="mb-3" type="checkbox" label="Clear cashflow month" checked={form.clearCashflow} onChange={(event) => update('clearCashflow', event.target.checked)} /><Button type="submit" variant="primary" className="w-100">Apply changes</Button></Form></Modal.Body></Modal>
}

function TransactionEditModal({ transaction, form, suggestions, cashbackCategories, cashbackAssignments, transactions, changeForm, save, remove, busy, close }) {
  return <Modal show onHide={close} centered size="lg" dialogClassName="transaction-edit-modal-dialog"><Modal.Header closeButton><Modal.Title><span className="eyebrow d-block">Edit transaction</span>{transaction.name}</Modal.Title></Modal.Header><Modal.Body><Form className="transaction-form transaction-edit-form" onSubmit={save}><div className="transaction-edit-full"><CategoryPicker label="Category" value={form.type} onChange={(value) => changeForm({ target: { name: 'type', value } })} /></div><Form.Group className="transaction-edit-half"><Form.Label htmlFor="edit-transaction-name">Name</Form.Label><TransactionNameTypeahead id="edit-transaction-name" value={form.name} suggestions={suggestions} onChange={(value) => changeForm({ target: { name: 'name', value } })} /></Form.Group><Form.Group className="transaction-edit-half"><Form.Label htmlFor="edit-transaction-notes">Notes (optional)</Form.Label><Form.Control as="textarea" rows={2} id="edit-transaction-notes" name="notes" value={form.notes} onChange={changeForm} placeholder="Add a note" maxLength={500} /></Form.Group><div className="transaction-edit-two-column transaction-edit-date-row"><Form.Group className="transaction-single-date-field"><Form.Label htmlFor="edit-transaction-date">Date</Form.Label><SingleDatePicker id="edit-transaction-date" value={form.date} onChange={(value) => changeForm({ target: { name: 'date', value } })} onChangeRaw={(event) => { const parsed = parseUserDate(event?.target?.value || ''); if (parsed) changeForm({ target: { name: 'date', value: formatIsoDate(parsed) } }) }} dateFormat={['M/d/yyyy', 'M/d', 'MMM d, yyyy']} placeholderText="M/D or M/D/YYYY" customInput={<Form.Control readOnly />} required /></Form.Group><Form.Group><Form.Label htmlFor="edit-transaction-amount">Dollar value</Form.Label><InputGroup><InputGroup.Text>$</InputGroup.Text><Form.Control id="edit-transaction-amount" name="amount" type="number" step="0.01" value={form.amount} onChange={changeForm} required /></InputGroup></Form.Group></div><div className="transaction-edit-two-column"><Form.Group><Form.Label htmlFor="edit-statement-month">Statement month</Form.Label><DatePicker id="edit-statement-month" selected={parseMonth(form.statementMonth)} onChange={(date) => changeForm({ target: { name: 'statementMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} required /></Form.Group><Form.Group><Form.Label htmlFor="edit-cashflow-month">Cashflow month (optional)</Form.Label><DatePicker id="edit-cashflow-month" selected={parseMonth(form.cashflowMonth)} onChange={(date) => changeForm({ target: { name: 'cashflowMonth', value: formatIsoMonth(date) } })} showMonthYearPicker showFullMonthYearPicker dateFormat="MMM yyyy" customInput={<Form.Control readOnly className="month-picker-control" />} isClearable /></Form.Group></div><div className="transaction-edit-full"><CashbackFields cardId={transaction.card_id} date={form.date} amount={form.amount} categoryId={form.cashbackCategoryId} assignments={cashbackAssignments} categories={cashbackCategories} transactions={transactions} transactionId={transaction.id} onCategoryChange={(value) => changeForm({ target: { name: 'cashbackCategoryId', value } })} /></div><div className="edit-actions transaction-edit-full"><label className="native-recurring-check edit-recurring-toggle"><input type="checkbox" id="edit-transaction-recurring" name="recurring" checked={form.recurring} onChange={changeForm} /> <span>Recurring transaction</span></label><Button type="button" variant="outline-danger" onClick={() => remove(transaction)}>Delete</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</Button></div></Form></Modal.Body></Modal>
}

function TransactionNameTypeahead({ id, value, suggestions, onChange }) {
  const commitSelection = (selected) => {
    const item = selected[0]
    onChange(typeof item === 'string' ? item : item?.label || '')
  }
  return <Typeahead id={id} options={suggestions} selected={value ? [value] : []} allowNew newSelectionPrefix="" onInputChange={(text) => onChange(text || '')} onChange={commitSelection} onBlur={(event) => onChange(event.target.value || '')} placeholder="e.g. Supermarket" inputProps={{ required: true, name: 'name' }} />
}

function parseDate(value) { return value ? new Date(value + 'T00:00:00') : null }
function normalizeStatementDay(value) {
  if (value === '' || value === null || value === undefined) return null
  const day = Number(value)
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : null
}
function parseUserDate(value) {
  const match = value.trim().match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/)
  if (!match) return null
  const month = Number(match[1])
  const day = Number(match[2])
  const year = match[3] ? (match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3])) : new Date().getFullYear()
  const parsed = new Date(year, month - 1, day)
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day ? parsed : null
}
function parseMonth(value) { return value ? new Date(value + '-01T00:00:00') : null }
function formatIsoDate(value) { return value ? value.getFullYear() + '-' + String(value.getMonth() + 1).padStart(2, '0') + '-' + String(value.getDate()).padStart(2, '0') : '' }

function SingleDatePicker({ value, onChange, onChangeRaw, customInput, ...props }) {
  const hasDate = Boolean(parseDate(value))
  const shiftDate = (offset) => {
    const current = parseDate(value)
    if (!current) return
    current.setDate(current.getDate() + offset)
    onChange(formatIsoDate(current))
  }
  return <div className="single-date-picker-controls">
    <Button type="button" size="sm" variant="outline-secondary" className="single-date-picker-nav" onClick={() => shiftDate(-1)} disabled={!hasDate} title="Previous day" aria-label="Previous day">‹</Button>
    <DatePicker {...props} selected={parseDate(value)} onChange={(date) => onChange(formatIsoDate(date))} onChangeRaw={onChangeRaw} customInput={customInput || <Form.Control readOnly />} />
    <Button type="button" size="sm" variant="outline-secondary" className="single-date-picker-today" onClick={() => onChange(formatIsoDate(new Date()))} title="Set date to today">Today</Button>
    <Button type="button" size="sm" variant="outline-secondary" className="single-date-picker-nav" onClick={() => shiftDate(1)} disabled={!hasDate} title="Next day" aria-label="Next day">›</Button>
  </div>
}
function formatIsoMonth(value) { return value ? value.getFullYear() + '-' + String(value.getMonth() + 1).padStart(2, '0') : '' }

function transactionType(value) { return TRANSACTION_TYPES.find((type) => type.value === value) || TRANSACTION_TYPES[3] }
function formatDate(value) { return new Date(value + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }
function formatShortDate(value) { return new Date(value + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) }
function formatMonth(value) { return new Date(value + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) }
function formatCompactAmount(value) { const amount = Number(value || 0); const sign = amount < 0 ? '-$' : '$'; const absolute = Math.abs(amount); if (absolute >= 1000000) return sign + (absolute / 1000000).toFixed(1).replace(/\.0$/, '') + 'M'; if (absolute >= 1000) return sign + (absolute / 1000).toFixed(1).replace(/\.0$/, '') + 'K'; return formatPlainAmount(amount) }
function formatPlainAmount(value) { const amount = Number(value || 0); return (amount < 0 ? '-$' : '$') + Math.abs(amount).toFixed(2) }
function formatAccountAmount(currency, value) {
  const code = currency || 'USD'
  const amount = Number(value || 0)
  const parts = new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).formatToParts(amount)
  return <>{parts.map((part, index) => part.type === 'currency' ? <span className="currency-symbol" key={index}>{part.value}</span> : <span key={index}>{part.value}</span>)}</>
}
function currencySymbol(currency) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((part) => part.type === 'currency')?.value || currency || 'USD'
}
function formatAmount(value) { const amount = Number(value); return <><span className="currency-symbol">{amount < 0 ? '-$' : '$'}</span>{Math.abs(amount).toFixed(2)}</> }
function Notice({ notice }) {
  const [show, setShow] = useState(true)
  useEffect(() => setShow(true), [notice])
  return <ToastContainer position="top-end" className="p-3 status-toast-container"><Toast show={show} onClose={() => setShow(false)} bg={notice.type === 'error' ? 'danger' : 'success'} autohide={notice.type !== 'error'} delay={4000} role={notice.type === 'error' ? 'alert' : 'status'}><Toast.Header closeButton><strong className="me-auto">{notice.type === 'error' ? 'Error' : 'Success'}</strong></Toast.Header><Toast.Body>{notice.text}</Toast.Body></Toast></ToastContainer>
}
