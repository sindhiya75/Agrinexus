import React, { useState, useEffect, useCallback } from 'react';
import {
  IndianRupee,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Lock,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Receipt,
  Scale,
  FileText,
  BarChart3,
  DollarSign,
  ChevronRight,
  Edit2,
  Check,
  X,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  FarmBudget,
  BudgetItemCreate,
  BudgetPreviewResponse,
  FarmExpense,
  FarmExpenseCreate,
  HarvestRecord,
  HarvestRecordCreate,
  BudgetFinancialSummary,
  ScenarioAnalysisResponse,
  AIFinancialInsightsResponse,
  ExpenseCategory,
  EXPENSE_CATEGORIES,
} from '../types/budget';
import { Farm, Field } from '../types/farm';
import {
  getBudgetsApi,
  getBudgetDetailsApi,
  previewBudgetApi,
  generateBudgetApi,
  approveBudgetApi,
  regenerateBudgetItemsApi,
  getBudgetSummaryApi,
  addBudgetItemApi,
  updateBudgetItemApi,
  deleteBudgetItemApi,
  recordExpenseApi,
  getExpensesApi,
  deleteExpenseApi,
  recordHarvestApi,
  getHarvestsApi,
  deleteHarvestApi,
  getScenarioAnalysisApi,
  getAIFinancialInsightsApi,
  uploadReceiptApi,
  getFarmsApi,
  getFieldsApi,
} from '../services/api';

export const SmartBudget: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // Budgets state
  const [budgets, setBudgets] = useState<FarmBudget[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState<string | null>(null);
  const [activeBudget, setActiveBudget] = useState<FarmBudget | null>(null);
  const [financialSummary, setFinancialSummary] = useState<BudgetFinancialSummary | null>(null);
  const [expenses, setExpenses] = useState<FarmExpense[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioAnalysisResponse | null>(null);
  const [aiInsights, setAiInsights] = useState<AIFinancialInsightsResponse | null>(null);

  // Farms / Fields metadata
  const [farms, setFarms] = useState<Farm[]>([]);
  const [fields, setFields] = useState<Field[]>([]);

  // Sub-tabs: 'planner' | 'expenses' | 'harvest' | 'scenarios' | 'ai_advisor'
  const [activeSubTab, setActiveSubTab] = useState<'planner' | 'expenses' | 'harvest' | 'scenarios' | 'ai_advisor'>('planner');

  // Loading & Error states
  const [loading, setLoading] = useState<boolean>(false);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [addItemModalOpen, setAddItemModalOpen] = useState<boolean>(false);
  const [targetCategoryForNewItem, setTargetCategoryForNewItem] = useState<ExpenseCategory>('land_preparation');
  const [addExpenseModalOpen, setAddExpenseModalOpen] = useState<boolean>(false);
  const [addHarvestModalOpen, setAddHarvestModalOpen] = useState<boolean>(false);
  const [approveConfirmModalOpen, setApproveConfirmModalOpen] = useState<boolean>(false);
  const [approvalNotes, setApprovalNotes] = useState<string>('');

  // Inline editing state for budget items
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState<number>(0);
  const [editPrice, setEditPrice] = useState<number>(0);

  // Scenario Fluctuation Parameters
  const [yieldVarPct, setYieldVarPct] = useState<number>(20);
  const [priceVarPct, setPriceVarPct] = useState<number>(15);
  const [costOverrunPct, setCostOverrunPct] = useState<number>(10);

  // Wizard state for new budget
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [wizFarmId, setWizFarmId] = useState<string>('');
  const [wizFieldId, setWizFieldId] = useState<string>('');
  const [wizCropName, setWizCropName] = useState<string>('Rice');
  const [wizVariety, setWizVariety] = useState<string>('');
  const [wizSeason, setWizSeason] = useState<string>('Kharif');
  const [wizArea, setWizArea] = useState<number>(1.0);
  const [wizSowingDate, setWizSowingDate] = useState<string>('');
  const [wizHarvestDate, setWizHarvestDate] = useState<string>('');
  const [wizNotes, setWizNotes] = useState<string>('');
  const [previewData, setPreviewData] = useState<BudgetPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  // Add Item form state
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemDesc, setNewItemDesc] = useState<string>('');
  const [newItemQty, setNewItemQty] = useState<number>(1);
  const [newItemUnit, setNewItemUnit] = useState<string>('units');
  const [newItemPrice, setNewItemPrice] = useState<number>(500);

  // Add Expense form state
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('land_preparation');
  const [expTitle, setExpTitle] = useState<string>('');
  const [expDate, setExpDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [expQty, setExpQty] = useState<number>(1);
  const [expUnit, setExpUnit] = useState<string>('units');
  const [expPrice, setExpPrice] = useState<number>(0);
  const [expVendor, setExpVendor] = useState<string>('');
  const [expPayMode, setExpPayMode] = useState<string>('upi');
  const [expLinkedItemId, setExpLinkedItemId] = useState<string>('');
  const [expReceiptFile, setExpReceiptFile] = useState<File | null>(null);
  const [expNotes, setExpNotes] = useState<string>('');

  // Add Harvest form state
  const [harDate, setHarDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [harCropName, setHarCropName] = useState<string>('');
  const [harFieldName, setHarFieldName] = useState<string>('');
  const [harQty, setHarQty] = useState<number>(10);
  const [harUnit, setHarUnit] = useState<string>('quintal');
  const [harPrice, setHarPrice] = useState<number>(2300);
  const [harBuyer, setHarBuyer] = useState<string>('APMC Mandi');
  const [harTransport, setHarTransport] = useState<number>(1000);
  const [harOtherDeduct, setHarOtherDeduct] = useState<number>(0);
  const [harNotes, setHarNotes] = useState<string>('');

  // Helper flash message
  const showToast = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  // 1. Initial Load: Farms & Budgets
  const loadInitialData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [farmsRes, budgetsRes] = await Promise.all([
        getFarmsApi(),
        getBudgetsApi(),
      ]);
      setFarms(farmsRes || []);
      setBudgets(budgetsRes || []);
      if (budgetsRes && budgetsRes.length > 0) {
        setSelectedBudgetId(budgetsRes[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load farm budgets');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load fields when selected farm in wizard changes
  useEffect(() => {
    if (wizFarmId) {
      getFieldsApi(wizFarmId).then(setFields).catch(() => setFields([]));
    } else {
      setFields([]);
    }
  }, [wizFarmId]);

  // 2. Load Selected Budget Details
  const loadSelectedBudgetDetails = useCallback(async (bId: string) => {
    setActionLoading(true);
    try {
      const [budgetDetail, summary, expList, harList, scenarioRes, aiRes] = await Promise.all([
        getBudgetDetailsApi(bId),
        getBudgetSummaryApi(bId),
        getExpensesApi(bId),
        getHarvestsApi(bId),
        getScenarioAnalysisApi(bId, { yield_variation_pct: yieldVarPct, price_variation_pct: priceVarPct, cost_overrun_pct: costOverrunPct }),
        getAIFinancialInsightsApi(bId),
      ]);
      setActiveBudget(budgetDetail);
      setFinancialSummary(summary);
      setExpenses(expList || []);
      setHarvests(harList || []);
      setScenarios(scenarioRes);
      setAiInsights(aiRes);
      setHarCropName(budgetDetail.crop_name);
      setHarFieldName(budgetDetail.field_name || '');
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch budget details');
    } finally {
      setActionLoading(false);
    }
  }, [yieldVarPct, priceVarPct, costOverrunPct]);

  useEffect(() => {
    if (selectedBudgetId) {
      loadSelectedBudgetDetails(selectedBudgetId);
    }
  }, [selectedBudgetId, loadSelectedBudgetDetails]);

  // Refresh scenario analysis when sliders change
  const refreshScenarios = async () => {
    if (!selectedBudgetId) return;
    try {
      const res = await getScenarioAnalysisApi(selectedBudgetId, {
        yield_variation_pct: yieldVarPct,
        price_variation_pct: priceVarPct,
        cost_overrun_pct: costOverrunPct,
      });
      setScenarios(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to recompute scenarios');
    }
  };

  // Preview Budget in Wizard
  const handlePreviewBudget = async () => {
    if (!wizFarmId || !wizCropName || wizArea <= 0) {
      setError('Please select a farm, crop name, and valid cultivation area.');
      return;
    }
    setPreviewLoading(true);
    setError(null);
    try {
      const res = await previewBudgetApi({
        farm_id: wizFarmId,
        field_id: wizFieldId || undefined,
        crop_name: wizCropName,
        variety: wizVariety || undefined,
        season: wizSeason,
        cultivation_area_ha: wizArea,
        sowing_date: wizSowingDate || undefined,
      });
      setPreviewData(res);
      setWizardStep(2);
    } catch (err: any) {
      setError(err?.message || 'Failed to preview budget');
    } finally {
      setPreviewLoading(false);
    }
  };

  // Generate Budget
  const handleGenerateBudget = async () => {
    setPreviewLoading(true);
    setError(null);
    try {
      const res = await generateBudgetApi({
        farm_id: wizFarmId,
        field_id: wizFieldId || undefined,
        crop_name: wizCropName,
        variety: wizVariety || undefined,
        season: wizSeason,
        cultivation_area_ha: wizArea,
        sowing_date: wizSowingDate || undefined,
        harvest_date: wizHarvestDate || undefined,
        notes: wizNotes || undefined,
      });
      setBudgets((prev) => [res, ...prev]);
      setSelectedBudgetId(res.id);
      setCreateModalOpen(false);
      setWizardStep(1);
      setPreviewData(null);
      showToast(`Budget for ${res.crop_name} generated successfully!`);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate budget');
    } finally {
      setPreviewLoading(false);
    }
  };

  // Inline Item Update
  const handleSaveInlineItem = async (itemId: string) => {
    if (!selectedBudgetId) return;
    try {
      const updatedItem = await updateBudgetItemApi(selectedBudgetId, itemId, {
        quantity: editQty,
        unit_price: editPrice,
      });
      setActiveBudget((prev) => {
        if (!prev) return null;
        const newItems = prev.items.map((it) => (it.id === itemId ? updatedItem : it));
        return { ...prev, items: newItems };
      });
      setEditingItemId(null);
      // Reload financial summary & scenarios
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Item updated and budget recalculated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update item');
    }
  };

  // Add Custom Item
  const handleAddCustomItem = async () => {
    if (!selectedBudgetId || !newItemName.trim() || newItemPrice <= 0) {
      setError('Please provide item name and unit price.');
      return;
    }
    try {
      const payload: BudgetItemCreate = {
        category: targetCategoryForNewItem,
        item_name: newItemName.trim(),
        description: newItemDesc.trim() || undefined,
        quantity: newItemQty,
        unit: newItemUnit.trim() || 'units',
        unit_price: newItemPrice,
      };
      const created = await addBudgetItemApi(selectedBudgetId, payload);
      setActiveBudget((prev) => {
        if (!prev) return null;
        return { ...prev, items: [...prev.items, created] };
      });
      setAddItemModalOpen(false);
      setNewItemName('');
      setNewItemDesc('');
      setNewItemQty(1);
      setNewItemPrice(500);
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Custom item added successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to add item');
    }
  };

  // Delete Budget Item
  const handleDeleteItem = async (itemId: string) => {
    if (!selectedBudgetId) return;
    if (!confirm('Are you sure you want to remove this item from the budget plan?')) return;
    try {
      await deleteBudgetItemApi(selectedBudgetId, itemId);
      setActiveBudget((prev) => {
        if (!prev) return null;
        return { ...prev, items: prev.items.filter((it) => it.id !== itemId) };
      });
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Item deleted and budget updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to delete item');
    }
  };

  // Approve Budget
  const handleApproveBudget = async () => {
    if (!selectedBudgetId) return;
    setActionLoading(true);
    try {
      const approved = await approveBudgetApi(selectedBudgetId, approvalNotes);
      setActiveBudget(approved);
      setApproveConfirmModalOpen(false);
      setApprovalNotes('');
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Budget approved and locked for cultivation tracking!');
    } catch (err: any) {
      setError(err?.message || 'Failed to approve budget');
    } finally {
      setActionLoading(false);
    }
  };

  // Reset to Defaults
  const handleResetToDefaults = async () => {
    if (!selectedBudgetId) return;
    if (!confirm('Reset non-custom items back to agronomic defaults? Custom added items will be kept.')) return;
    setActionLoading(true);
    try {
      const regenerated = await regenerateBudgetItemsApi(selectedBudgetId);
      setActiveBudget(regenerated);
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Budget items reset to agronomic benchmark defaults.');
    } catch (err: any) {
      setError(err?.message || 'Failed to reset items');
    } finally {
      setActionLoading(false);
    }
  };

  // Record Expense
  const handleRecordExpense = async () => {
    if (!selectedBudgetId || !expTitle.trim() || expPrice <= 0) {
      setError('Please enter expense title and valid price.');
      return;
    }
    setActionLoading(true);
    try {
      let receiptUrl: string | undefined = undefined;
      if (expReceiptFile) {
        const uploadRes = await uploadReceiptApi(selectedBudgetId, expReceiptFile);
        receiptUrl = uploadRes.receipt_url;
      }

      const payload: FarmExpenseCreate = {
        budget_item_id: expLinkedItemId || undefined,
        category: expCategory,
        item_name: expTitle.trim(),
        expense_date: expDate,
        quantity: expQty,
        unit: expUnit,
        unit_price: expPrice,
        vendor_supplier: expVendor.trim() || undefined,
        payment_mode: expPayMode,
        receipt_url: receiptUrl,
        notes: expNotes.trim() || undefined,
      };

      const recorded = await recordExpenseApi(selectedBudgetId, payload);
      setExpenses((prev) => [recorded, ...prev]);
      setAddExpenseModalOpen(false);
      // Reset form
      setExpTitle('');
      setExpPrice(0);
      setExpQty(1);
      setExpVendor('');
      setExpReceiptFile(null);
      setExpNotes('');
      // Refresh summary
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Expense recorded successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to record expense');
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Expense
  const handleDeleteExpense = async (expId: string) => {
    if (!selectedBudgetId) return;
    if (!confirm('Delete this expense record?')) return;
    try {
      await deleteExpenseApi(selectedBudgetId, expId);
      setExpenses((prev) => prev.filter((e) => e.id !== expId));
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Expense removed.');
    } catch (err: any) {
      setError(err?.message || 'Failed to delete expense');
    }
  };

  // Record Harvest Batch
  const handleRecordHarvest = async () => {
    if (!selectedBudgetId || !harCropName.trim() || harQty <= 0 || harPrice <= 0) {
      setError('Please provide crop name, quantity and selling price.');
      return;
    }
    setActionLoading(true);
    try {
      const payload: HarvestRecordCreate = {
        harvest_date: harDate,
        crop_name: harCropName.trim(),
        field_name: harFieldName.trim() || undefined,
        quantity: harQty,
        unit: harUnit,
        selling_price_per_unit: harPrice,
        buyer_market: harBuyer.trim() || undefined,
        transportation_cost: harTransport,
        other_expenses: harOtherDeduct,
        notes: harNotes.trim() || undefined,
      };

      const recorded = await recordHarvestApi(selectedBudgetId, payload);
      setHarvests((prev) => [recorded, ...prev]);
      setAddHarvestModalOpen(false);
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Harvest batch logged successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to record harvest batch');
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Harvest Record
  const handleDeleteHarvest = async (harId: string) => {
    if (!selectedBudgetId) return;
    if (!confirm('Delete this harvest sales batch?')) return;
    try {
      await deleteHarvestApi(selectedBudgetId, harId);
      setHarvests((prev) => prev.filter((h) => h.id !== harId));
      getBudgetSummaryApi(selectedBudgetId).then(setFinancialSummary);
      showToast('Harvest record deleted.');
    } catch (err: any) {
      setError(err?.message || 'Failed to delete harvest');
    }
  };

  // If user is not authenticated
  if (!isAuthenticated) {
    return (
      <div className="bg-white rounded-2xl p-8 max-w-xl mx-auto shadow-sm border border-[#cfe2d5] text-center mt-12">
        <IndianRupee className="w-14 h-14 text-forest-700 mx-auto mb-4 p-3 bg-forest-50 rounded-2xl" />
        <h2 className="text-2xl font-bold text-forest-900 mb-2">Smart Farming Budget & Finances</h2>
        <p className="text-forest-600 mb-6">
          Please log in or register to plan cultivation budgets, record expenses, track mandi sales, and optimize farm profitability with AI insights.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Toast Alert */}
      {successMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-fade-in text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-center justify-between text-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white border border-[#cfe2d5] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-forest-100 text-forest-800">
              Financial Intelligence
            </span>
            {activeBudget && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                  activeBudget.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                }`}
              >
                {activeBudget.status}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 flex items-center gap-2.5">
            <IndianRupee className="w-7 h-7 text-forest-700 p-1 bg-forest-50 rounded-lg border border-forest-200" />
            Smart Cultivation Budget & Finance
          </h1>
          <p className="text-forest-600 text-sm mt-1">
            Plan input costs, track actual field expenses, manage harvest batches, and analyze profit margins.
          </p>
        </div>

        {/* Budget Switcher & Create Action */}
        <div className="flex flex-wrap items-center gap-3">
          {budgets.length > 0 && (
            <div className="relative min-w-[200px]">
              <select
                value={selectedBudgetId || ''}
                onChange={(e) => setSelectedBudgetId(e.target.value)}
                className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:ring-forest-500 focus:outline-none appearance-none cursor-pointer"
              >
                {budgets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.crop_name} ({b.season} · {b.cultivation_area_ha} ha) - {b.status.toUpperCase()}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-forest-600">
                <ChevronRight className="w-4 h-4 transform rotate-90" />
              </div>
            </div>
          )}

          <button
            onClick={() => {
              setWizardStep(1);
              setPreviewData(null);
              setCreateModalOpen(true);
            }}
            className="flex items-center gap-2 bg-forest-700 hover:bg-forest-800 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm transition-colors text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Budget Plan</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-forest-200 border-t-forest-700 mb-3" />
          <p className="text-forest-600 font-medium">Loading farming budgets & financial benchmarks...</p>
        </div>
      ) : !activeBudget ? (
        <div className="bg-white border border-[#cfe2d5] rounded-2xl p-10 text-center max-w-xl mx-auto shadow-sm">
          <IndianRupee className="w-16 h-16 text-forest-600 mx-auto mb-4 p-4 bg-forest-50 rounded-2xl" />
          <h3 className="text-xl font-bold text-forest-900 mb-2">No Cultivation Budget Plans Yet</h3>
          <p className="text-forest-600 text-sm mb-6">
            Get started by generating an agronomic budget plan for your farm. AgriNexus AI pre-calculates land preparation, seeds, fertilizers, and labour costs tailored to your field area.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="bg-forest-700 hover:bg-forest-800 text-white font-semibold px-6 py-3 rounded-xl shadow transition-colors inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>Create First Budget</span>
          </button>
        </div>
      ) : (
        <>
          {/* Top KPI Cards (Summary) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Planned vs Approved Budget */}
            <div className="bg-white border border-[#cfe2d5] p-5 rounded-2xl shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-forest-600 text-xs font-semibold uppercase tracking-wider mb-2">
                <span>Planned Budget</span>
                <DollarSign className="w-4 h-4 text-forest-500" />
              </div>
              <div className="text-2xl font-bold text-forest-950">
                ₹{((financialSummary?.approved_budget || activeBudget.total_estimated_cost) ?? 0).toLocaleString('en-IN')}
              </div>
              <div className="flex items-center justify-between text-xs mt-3 pt-3 border-t border-forest-100">
                <span className="text-forest-600">Break-even Price:</span>
                <span className="font-semibold text-forest-900">
                  ₹{Math.round(financialSummary?.break_even_price || activeBudget.break_even_price || 0).toLocaleString('en-IN')} / {activeBudget.yield_unit}
                </span>
              </div>
            </div>

            {/* Actual Spending & Progress */}
            <div className="bg-white border border-[#cfe2d5] p-5 rounded-2xl shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-forest-600 text-xs font-semibold uppercase tracking-wider mb-2">
                <span>Actual Spent</span>
                <Receipt className="w-4 h-4 text-forest-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <div className="text-2xl font-bold text-forest-950">
                  ₹{(financialSummary?.total_actual_spent || 0).toLocaleString('en-IN')}
                </div>
                <span className="text-xs font-medium text-forest-500">
                  ({financialSummary?.spending_percentage || 0}%)
                </span>
              </div>
              {/* Progress bar */}
              <div className="mt-3 pt-3 border-t border-forest-100">
                <div className="w-full bg-forest-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      (financialSummary?.spending_percentage || 0) > 100
                        ? 'bg-rose-500'
                        : (financialSummary?.spending_percentage || 0) > 85
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, financialSummary?.spending_percentage || 0)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Expected Revenue vs Actual Harvest */}
            <div className="bg-white border border-[#cfe2d5] p-5 rounded-2xl shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-forest-600 text-xs font-semibold uppercase tracking-wider mb-2">
                <span>Harvest Revenue</span>
                <Scale className="w-4 h-4 text-forest-500" />
              </div>
              <div className="text-2xl font-bold text-forest-950">
                ₹{(financialSummary?.net_harvest_revenue || 0).toLocaleString('en-IN')}
              </div>
              <div className="flex items-center justify-between text-xs mt-3 pt-3 border-t border-forest-100">
                <span className="text-forest-600">Expected Target:</span>
                <span className="font-semibold text-forest-900">
                  ₹{(financialSummary?.expected_revenue || activeBudget.expected_revenue || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Net Profit & ROI */}
            <div className="bg-white border border-[#cfe2d5] p-5 rounded-2xl shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-forest-600 text-xs font-semibold uppercase tracking-wider mb-2">
                <span>Profit / Margin</span>
                {(financialSummary?.actual_profit_loss || 0) >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-600" />
                )}
              </div>
              <div
                className={`text-2xl font-bold ${
                  (financialSummary?.actual_profit_loss || 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                ₹{(financialSummary?.actual_profit_loss || financialSummary?.expected_profit || 0).toLocaleString('en-IN')}
              </div>
              <div className="flex items-center justify-between text-xs mt-3 pt-3 border-t border-forest-100">
                <span className="text-forest-600">Projected ROI:</span>
                <span className="font-semibold text-emerald-700">
                  {financialSummary?.roi_percentage || activeBudget.roi_percentage || 0}%
                </span>
              </div>
            </div>
          </div>

          {/* Sub-Tabs Navigation */}
          <div className="bg-white border border-[#cfe2d5] rounded-2xl p-1.5 shadow-sm flex flex-wrap gap-1">
            <button
              onClick={() => setActiveSubTab('planner')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                activeSubTab === 'planner'
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Budget Items ({activeBudget.items.length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('expenses')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                activeSubTab === 'expenses'
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Actual Expenses ({expenses.length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('harvest')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                activeSubTab === 'harvest'
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              <Scale className="w-4 h-4" />
              <span>Harvest & Sales ({harvests.length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('scenarios')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                activeSubTab === 'scenarios'
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Scenario Analysis</span>
            </button>

            <button
              onClick={() => setActiveSubTab('ai_advisor')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                activeSubTab === 'ai_advisor'
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-forest-700 hover:bg-forest-50'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>AI Advisor</span>
            </button>
          </div>

          {/* ============================================================== */}
          {/* TAB 1: BUDGET PLANNER & LINE ITEMS */}
          {/* ============================================================== */}
          {activeSubTab === 'planner' && (
            <div className="space-y-6">
              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#cfe2d5] rounded-2xl p-4 shadow-sm">
                <div className="flex items-center gap-2 text-sm text-forest-700">
                  <span className="font-semibold text-forest-900">{activeBudget.crop_name}</span>
                  {activeBudget.variety && <span>({activeBudget.variety})</span>}
                  <span>·</span>
                  <span>{activeBudget.cultivation_area_ha} Hectares</span>
                  <span>·</span>
                  <span className="capitalize">{activeBudget.season} Season</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleResetToDefaults}
                    disabled={actionLoading}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-forest-300 text-forest-700 hover:bg-forest-50 transition-colors"
                    title="Reset items back to agronomic benchmarks"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>

                  {activeBudget.status === 'draft' ? (
                    <button
                      onClick={() => setApproveConfirmModalOpen(true)}
                      className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Approve & Lock Budget</span>
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>Budget Approved</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Categorized Items Table */}
              <div className="space-y-4">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const itemsInCat = activeBudget.items.filter((it) => it.category === cat.key);
                  const subtotal = itemsInCat.reduce((acc, it) => acc + (it.estimated_cost || 0), 0);
                  const budgetTotal = activeBudget.total_estimated_cost || 1;
                  const catPct = Math.round((subtotal / budgetTotal) * 100);

                  return (
                    <div
                      key={cat.key}
                      className="bg-white border border-[#cfe2d5] rounded-2xl shadow-sm overflow-hidden"
                    >
                      {/* Category Header */}
                      <div className="bg-[#f8fbf9] border-b border-[#cfe2d5] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${cat.color}`}>
                            {cat.label}
                          </span>
                          <span className="text-xs text-forest-500 font-medium">
                            {itemsInCat.length} {itemsInCat.length === 1 ? 'item' : 'items'} ({catPct}% of budget)
                          </span>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-sm font-bold text-forest-900">
                            Subtotal: ₹{subtotal.toLocaleString('en-IN')}
                          </div>
                          <button
                            onClick={() => {
                              setTargetCategoryForNewItem(cat.key);
                              setAddItemModalOpen(true);
                            }}
                            className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-forest-100 text-forest-800 hover:bg-forest-200 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Item</span>
                          </button>
                        </div>
                      </div>

                      {/* Items List */}
                      {itemsInCat.length === 0 ? (
                        <div className="p-4 text-center text-xs text-forest-500 italic">
                          No items planned in this category yet. Click "+ Add Item" to specify costs.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-[#f0f6f2] text-forest-700 text-xs font-semibold uppercase tracking-wider">
                              <tr>
                                <th className="px-5 py-2.5">Item Name</th>
                                <th className="px-4 py-2.5">Quantity</th>
                                <th className="px-4 py-2.5">Unit</th>
                                <th className="px-4 py-2.5">Unit Price</th>
                                <th className="px-4 py-2.5">Estimated Cost</th>
                                <th className="px-4 py-2.5">Source</th>
                                <th className="px-4 py-2.5 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e3ece5]">
                              {itemsInCat.map((item) => {
                                const isEditing = editingItemId === item.id;

                                return (
                                  <tr key={item.id} className="hover:bg-forest-50/50 transition-colors">
                                    <td className="px-5 py-3">
                                      <div className="font-semibold text-forest-950">{item.item_name}</div>
                                      {item.description && (
                                        <div className="text-xs text-forest-500 mt-0.5 max-w-sm truncate">
                                          {item.description}
                                        </div>
                                      )}
                                    </td>

                                    <td className="px-4 py-3">
                                      {isEditing ? (
                                        <input
                                          type="number"
                                          step="0.1"
                                          min="0"
                                          value={editQty}
                                          onChange={(e) => setEditQty(parseFloat(e.target.value) || 0)}
                                          className="w-20 px-2 py-1 text-xs border border-forest-300 rounded focus:ring-1 focus:ring-forest-600"
                                        />
                                      ) : (
                                        <span className="font-medium text-forest-800">{item.quantity}</span>
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-forest-600 text-xs">{item.unit}</td>

                                    <td className="px-4 py-3">
                                      {isEditing ? (
                                        <input
                                          type="number"
                                          step="1"
                                          min="0"
                                          value={editPrice}
                                          onChange={(e) => setEditPrice(parseFloat(e.target.value) || 0)}
                                          className="w-24 px-2 py-1 text-xs border border-forest-300 rounded focus:ring-1 focus:ring-forest-600"
                                        />
                                      ) : (
                                        <span className="font-medium text-forest-800">
                                          ₹{item.unit_price.toLocaleString('en-IN')}
                                        </span>
                                      )}
                                    </td>

                                    <td className="px-4 py-3 font-bold text-forest-900">
                                      ₹{(isEditing ? editQty * editPrice : item.estimated_cost).toLocaleString('en-IN')}
                                    </td>

                                    <td className="px-4 py-3">
                                      {item.is_custom ? (
                                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                                          Custom
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                          Template
                                        </span>
                                      )}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                      <div className="flex items-center justify-end gap-1.5">
                                        {isEditing ? (
                                          <>
                                            <button
                                              onClick={() => handleSaveInlineItem(item.id)}
                                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                                              title="Save changes"
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              onClick={() => setEditingItemId(null)}
                                              className="p-1.5 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors"
                                              title="Cancel edit"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </>
                                        ) : (
                                          <>
                                            <button
                                              onClick={() => {
                                                setEditingItemId(item.id);
                                                setEditQty(item.quantity);
                                                setEditPrice(item.unit_price);
                                              }}
                                              className="p-1.5 rounded-lg text-forest-600 hover:bg-forest-100 hover:text-forest-900 transition-colors"
                                              title="Edit quantity / price"
                                            >
                                              <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              onClick={() => handleDeleteItem(item.id)}
                                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                              title="Delete item"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: ACTUAL EXPENSE TRACKER */}
          {/* ============================================================== */}
          {activeSubTab === 'expenses' && (
            <div className="space-y-6">
              {/* Category Spending Variance Breakdown */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-forest-900">Category Expense Variance</h3>
                    <p className="text-xs text-forest-500">
                      Comparing planned budget allocation vs actual money spent in the field.
                    </p>
                  </div>
                  <button
                    onClick={() => setAddExpenseModalOpen(true)}
                    className="flex items-center gap-2 bg-forest-700 hover:bg-forest-800 text-white font-medium px-4 py-2 rounded-xl text-sm shadow transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Log New Expense</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {financialSummary?.category_breakdown.map((cat) => {
                    const isOver = cat.variance < 0;
                    return (
                      <div
                        key={cat.category}
                        className="p-3.5 rounded-xl border border-[#cfe2d5] bg-[#f8fbf9] flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                          <span className="truncate max-w-[120px]">{cat.category.replace('_', ' ')}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] ${
                              isOver ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {cat.percentage_spent}%
                          </span>
                        </div>

                        <div className="text-lg font-bold text-forest-950 my-1">
                          ₹{cat.actual_spent.toLocaleString('en-IN')}
                        </div>

                        <div className="text-xs text-forest-500 flex items-center justify-between pt-2 border-t border-forest-100">
                          <span>Budget: ₹{cat.budgeted.toLocaleString('en-IN')}</span>
                          <span className={isOver ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                            {isOver ? `Over: ₹${Math.abs(cat.variance)}` : `Left: ₹${cat.variance}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Expenses Table */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#cfe2d5] flex items-center justify-between bg-[#f8fbf9]">
                  <h3 className="font-bold text-forest-900 text-base">Recorded Expense Receipts & Invoices</h3>
                  <span className="text-xs text-forest-500 font-medium">Total: {expenses.length} records</span>
                </div>

                {expenses.length === 0 ? (
                  <div className="py-12 text-center text-forest-500 text-sm">
                    No field expenses recorded yet. Click "+ Log New Expense" to record fertilizer purchases, diesel costs, or worker wages.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#f0f6f2] text-forest-700 text-xs font-semibold uppercase tracking-wider">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-4 py-3">Expense Item</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Vendor / Shop</th>
                          <th className="px-4 py-3">Payment</th>
                          <th className="px-4 py-3">Amount</th>
                          <th className="px-4 py-3">Receipt</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e3ece5]">
                        {expenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-forest-50/50 transition-colors">
                            <td className="px-5 py-3 text-forest-600 text-xs font-medium">{exp.expense_date}</td>
                            <td className="px-4 py-3 font-semibold text-forest-900">{exp.item_name}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-forest-100 text-forest-800 uppercase">
                                {exp.category.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-forest-600 text-xs">{exp.vendor_supplier || '—'}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 uppercase">
                                {exp.payment_mode}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-bold text-forest-950">
                              ₹{exp.total_amount.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3">
                              {exp.receipt_url ? (
                                <a
                                  href={exp.receipt_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-forest-700 font-semibold flex items-center gap-1 hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>View</span>
                                </a>
                              ) : (
                                <span className="text-xs text-forest-400">None</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => handleDeleteExpense(exp.id)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                title="Delete expense"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: HARVEST & REVENUE (P&L) */}
          {/* ============================================================== */}
          {activeSubTab === 'harvest' && (
            <div className="space-y-6">
              {/* Financial P&L Scorecard */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-lg font-bold text-forest-950">Cultivation Profit & Loss Scorecard</h3>
                    <p className="text-xs text-forest-500">
                      Realized net income after deducing transport, mandi fees, and total field expenses.
                    </p>
                  </div>
                  <button
                    onClick={() => setAddHarvestModalOpen(true)}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-2 rounded-xl text-sm shadow transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Log Harvest Sale Batch</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Gross Revenue */}
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
                    <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">Gross Sales</span>
                    <div className="text-2xl font-bold text-emerald-950 mt-1">
                      ₹{(financialSummary?.gross_harvest_revenue || 0).toLocaleString('en-IN')}
                    </div>
                    <p className="text-xs text-emerald-700 mt-1">
                      Total Production: {financialSummary?.total_harvest_quantity || 0} {activeBudget.yield_unit}
                    </p>
                  </div>

                  {/* Harvest Logistics & Actual Costs */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Expenses & Deductions
                    </span>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                      ₹{((financialSummary?.total_actual_spent || 0) + (financialSummary?.total_harvest_expenses || 0)).toLocaleString('en-IN')}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Field Costs: ₹{(financialSummary?.total_actual_spent || 0).toLocaleString('en-IN')} · Transport: ₹{(financialSummary?.total_harvest_expenses || 0).toLocaleString('en-IN')}
                    </p>
                  </div>

                  {/* Net Realized Profit / Loss */}
                  <div
                    className={`p-4 rounded-xl border ${
                      (financialSummary?.actual_profit_loss || 0) >= 0
                        ? 'border-emerald-300 bg-emerald-100/50'
                        : 'border-rose-300 bg-rose-100/50'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        (financialSummary?.actual_profit_loss || 0) >= 0 ? 'text-emerald-800' : 'text-rose-800'
                      }`}
                    >
                      Final Realized Net Profit
                    </span>
                    <div
                      className={`text-2xl font-black mt-1 ${
                        (financialSummary?.actual_profit_loss || 0) >= 0 ? 'text-emerald-900' : 'text-rose-900'
                      }`}
                    >
                      ₹{(financialSummary?.actual_profit_loss || 0).toLocaleString('en-IN')}
                    </div>
                    <p className="text-xs font-semibold mt-1 text-forest-700">
                      Realized ROI: {financialSummary?.actual_roi_percentage || 0}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Harvest Batches List */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-[#cfe2d5] flex items-center justify-between bg-[#f8fbf9]">
                  <h3 className="font-bold text-forest-900 text-base">Harvest Sales & Mandi Dispatches</h3>
                  <span className="text-xs text-forest-500 font-medium">Total: {harvests.length} batches</span>
                </div>

                {harvests.length === 0 ? (
                  <div className="py-12 text-center text-forest-500 text-sm">
                    No harvest batches recorded yet. When you sell produce to mandis, traders or retail, record them here to calculate net profitability.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#f0f6f2] text-forest-700 text-xs font-semibold uppercase tracking-wider">
                        <tr>
                          <th className="px-5 py-3">Harvest Date</th>
                          <th className="px-4 py-3">Quantity</th>
                          <th className="px-4 py-3">Selling Price</th>
                          <th className="px-4 py-3">Gross Revenue</th>
                          <th className="px-4 py-3">Buyer / Mandi</th>
                          <th className="px-4 py-3">Transport & Deduct</th>
                          <th className="px-4 py-3">Net Revenue</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e3ece5]">
                        {harvests.map((h) => (
                          <tr key={h.id} className="hover:bg-forest-50/50 transition-colors">
                            <td className="px-5 py-3 text-forest-600 text-xs font-medium">{h.harvest_date}</td>
                            <td className="px-4 py-3 font-semibold text-forest-900">
                              {h.quantity} {h.unit}
                            </td>
                            <td className="px-4 py-3 text-forest-800 text-xs">
                              ₹{h.selling_price_per_unit.toLocaleString('en-IN')} / {h.unit}
                            </td>
                            <td className="px-4 py-3 font-semibold text-forest-900">
                              ₹{h.gross_revenue.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-forest-600 text-xs">{h.buyer_market || '—'}</td>
                            <td className="px-4 py-3 text-rose-600 text-xs">
                              -₹{(h.transportation_cost + h.other_expenses).toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-800">
                              ₹{h.net_revenue.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => handleDeleteHarvest(h.id)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                title="Delete harvest batch"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: SCENARIO ANALYSIS & STRESS TEST */}
          {/* ============================================================== */}
          {activeSubTab === 'scenarios' && (
            <div className="space-y-6">
              {/* Controls Card */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-bold text-forest-950 text-base">Cultivation Sensitivity & Stress Testing</h3>
                    <p className="text-xs text-forest-500">
                      Simulate financial risks under varying monsoons, market price drops, and input cost inflation.
                    </p>
                  </div>
                  <button
                    onClick={refreshScenarios}
                    className="flex items-center gap-1.5 bg-forest-100 hover:bg-forest-200 text-forest-800 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Recalculate Scenarios</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-forest-800 mb-1">
                      <span>Yield Fluctuation:</span>
                      <span className="text-forest-700">±{yieldVarPct}%</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="40"
                      value={yieldVarPct}
                      onChange={(e) => setYieldVarPct(parseInt(e.target.value))}
                      className="w-full accent-forest-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-forest-800 mb-1">
                      <span>Mandi Price Fluctuation:</span>
                      <span className="text-forest-700">±{priceVarPct}%</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="40"
                      value={priceVarPct}
                      onChange={(e) => setPriceVarPct(parseInt(e.target.value))}
                      className="w-full accent-forest-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-forest-800 mb-1">
                      <span>Cost Overrun / Inflation:</span>
                      <span className="text-forest-700">+{costOverrunPct}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={costOverrunPct}
                      onChange={(e) => setCostOverrunPct(parseInt(e.target.value))}
                      className="w-full accent-forest-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* 3 Scenario Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {scenarios?.scenarios.map((sc) => {
                  const isPessimistic = sc.name.includes('Pessimistic') || sc.name.includes('Low');
                  const isOptimistic = sc.name.includes('Optimistic') || sc.name.includes('High');

                  return (
                    <div
                      key={sc.name}
                      className={`bg-white border rounded-2xl p-5 shadow-sm flex flex-col justify-between ${
                        isPessimistic
                          ? 'border-rose-200 bg-rose-50/20'
                          : isOptimistic
                          ? 'border-emerald-200 bg-emerald-50/20'
                          : 'border-forest-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              isPessimistic
                                ? 'bg-rose-100 text-rose-800'
                                : isOptimistic
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-forest-100 text-forest-800'
                            }`}
                          >
                            {sc.name}
                          </span>
                          <span className="text-xs font-semibold text-forest-600">ROI: {sc.roi_percentage}%</span>
                        </div>
                        <p className="text-xs text-forest-500 mb-4">{sc.description}</p>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex justify-between py-1 border-b border-forest-100">
                            <span className="text-forest-600">Expected Yield:</span>
                            <span className="font-semibold text-forest-900">
                              {sc.yield_total} {scenarios.yield_unit}
                            </span>
                          </div>

                          <div className="flex justify-between py-1 border-b border-forest-100">
                            <span className="text-forest-600">Selling Price:</span>
                            <span className="font-semibold text-forest-900">
                              ₹{sc.selling_price_per_unit.toLocaleString('en-IN')} / {scenarios.yield_unit}
                            </span>
                          </div>

                          <div className="flex justify-between py-1 border-b border-forest-100">
                            <span className="text-forest-600">Total Cultivation Cost:</span>
                            <span className="font-semibold text-forest-900">
                              ₹{sc.total_expenses.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="flex justify-between py-1 border-b border-forest-100">
                            <span className="text-forest-600">Gross Revenue:</span>
                            <span className="font-semibold text-forest-900">
                              ₹{sc.gross_revenue.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="flex justify-between py-1 border-b border-forest-100">
                            <span className="text-forest-600">Break-even Price:</span>
                            <span className="font-semibold text-forest-900">
                              ₹{sc.break_even_price.toLocaleString('en-IN')} / {scenarios.yield_unit}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-3 border-t border-forest-100 flex items-baseline justify-between">
                        <span className="text-xs font-bold text-forest-700">Projected Net Profit:</span>
                        <span
                          className={`text-xl font-bold ${
                            sc.net_profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ₹{sc.net_profit.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: AI FINANCIAL ADVISOR */}
          {/* ============================================================== */}
          {activeSubTab === 'ai_advisor' && aiInsights && (
            <div className="space-y-6">
              {/* Executive Summary Card */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
                    <Sparkles className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-forest-950 text-base">AI Agronomic Financial Assessment</h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          aiInsights.investment_health === 'on_track'
                            ? 'bg-emerald-100 text-emerald-800'
                            : aiInsights.investment_health === 'moderate_risk'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        Health: {aiInsights.investment_health.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-forest-700 leading-relaxed bg-[#f8fbf9] p-4 rounded-xl border border-[#cfe2d5]">
                  {aiInsights.executive_summary}
                </p>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-forest-50/70 border border-forest-200 text-xs text-forest-800">
                    <div className="font-bold mb-1 flex items-center gap-1.5 text-forest-900">
                      <Scale className="w-4 h-4 text-forest-700" />
                      <span>Price Sensitivity Analysis</span>
                    </div>
                    {aiInsights.price_sensitivity_analysis}
                  </div>

                  <div className="p-4 rounded-xl bg-forest-50/70 border border-forest-200 text-xs text-forest-800">
                    <div className="font-bold mb-1 flex items-center gap-1.5 text-forest-900">
                      <TrendingUp className="w-4 h-4 text-forest-700" />
                      <span>ROI & Risk Commentary</span>
                    </div>
                    {aiInsights.projected_roi_commentary}
                  </div>
                </div>
              </div>

              {/* Top Cost Drivers */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-6 shadow-sm">
                <h3 className="font-bold text-forest-950 text-base mb-1">Top Cultivation Cost Drivers</h3>
                <p className="text-xs text-forest-500 mb-4">
                  These inputs constitute the largest portion of your budget. Efficient sourcing here yields maximum savings.
                </p>

                <div className="space-y-3">
                  {aiInsights.top_cost_drivers.map((driver, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-forest-100 bg-[#f8fbf9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-forest-200 text-forest-900 flex items-center justify-center text-xs font-bold">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-forest-950 text-sm">{driver.item_name}</div>
                          <span className="text-[11px] text-forest-500 uppercase tracking-wider">
                            {driver.category.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-sm">
                        <span className="font-bold text-forest-900">₹{driver.amount.toLocaleString('en-IN')}</span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-xs">
                          {driver.percentage_of_budget}% of Budget
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Agronomic Cost-Saving Tips */}
              <div className="bg-white border border-[#cfe2d5] rounded-2xl p-6 shadow-sm">
                <h3 className="font-bold text-forest-950 text-base mb-1">Recommended Agronomic Cost Reductions</h3>
                <p className="text-xs text-forest-500 mb-4">
                  Research-backed strategies from ICAR and Agricultural Universities to trim input costs without hurting yield.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {aiInsights.cost_reduction_suggestions.map((tip, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1.5">
                          <span>{tip.category.replace('_', ' ')}</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px]">
                            {tip.potential_savings}
                          </span>
                        </div>
                        <p className="text-xs text-forest-800 leading-relaxed mt-2">{tip.tip}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: CREATE BUDGET WIZARD */}
      {/* ============================================================== */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#cfe2d5] rounded-3xl p-6 max-w-xl w-full shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between pb-4 border-b border-forest-100">
              <div className="flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-forest-700" />
                <h3 className="text-lg font-bold text-forest-950">
                  {wizardStep === 1 ? 'New Cultivation Budget Plan' : 'Budget Estimate Preview'}
                </h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-forest-400 hover:text-forest-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {wizardStep === 1 ? (
              <div className="space-y-4 pt-4">
                {/* Farm selection */}
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                    Select Farm *
                  </label>
                  <select
                    value={wizFarmId}
                    onChange={(e) => setWizFarmId(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                  >
                    <option value="">-- Choose Farm --</option>
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.total_area_hectares} ha)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Field selection */}
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                    Field (Optional)
                  </label>
                  <select
                    value={wizFieldId}
                    onChange={(e) => {
                      setWizFieldId(e.target.value);
                      const f = fields.find((item) => item.id === e.target.value);
                      if (f && f.area_hectares) {
                        setWizArea(f.area_hectares);
                      }
                    }}
                    disabled={!wizFarmId}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500 disabled:opacity-50"
                  >
                    <option value="">-- Entire Farm or Unassigned Field --</option>
                    {fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.area_hectares} ha · {f.soil_type || 'Field'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Crop & Season */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Crop Name *
                    </label>
                    <input
                      type="text"
                      value={wizCropName}
                      onChange={(e) => setWizCropName(e.target.value)}
                      placeholder="e.g. Rice, Wheat, Tomato"
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Season *
                    </label>
                    <select
                      value={wizSeason}
                      onChange={(e) => setWizSeason(e.target.value)}
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    >
                      <option value="Kharif">Kharif (Monsoon)</option>
                      <option value="Rabi">Rabi (Winter)</option>
                      <option value="Zaid">Zaid (Summer)</option>
                      <option value="Year-round">Year-round</option>
                    </select>
                  </div>
                </div>

                {/* Cultivation Area */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Cultivation Area (Hectares) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={wizArea}
                      onChange={(e) => setWizArea(parseFloat(e.target.value) || 0.1)}
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Variety (Optional)
                    </label>
                    <input
                      type="text"
                      value={wizVariety}
                      onChange={(e) => setWizVariety(e.target.value)}
                      placeholder="e.g. Basmati, Sharbati"
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    />
                  </div>
                </div>

                {/* Sowing Date & Harvest Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Target Sowing Date
                    </label>
                    <input
                      type="date"
                      value={wizSowingDate}
                      onChange={(e) => setWizSowingDate(e.target.value)}
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                      Expected Harvest Date
                    </label>
                    <input
                      type="date"
                      value={wizHarvestDate}
                      onChange={(e) => setWizHarvestDate(e.target.value)}
                      className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                    />
                  </div>
                </div>

                {/* Plan Notes */}
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase tracking-wider mb-1">
                    Budget Plan Notes
                  </label>
                  <input
                    type="text"
                    value={wizNotes}
                    onChange={(e) => setWizNotes(e.target.value)}
                    placeholder="e.g. Seasonal commercial paddy crop with hybrid seed"
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] text-forest-900 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-forest-500"
                  />
                </div>

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handlePreviewBudget}
                    disabled={previewLoading || !wizFarmId || !wizCropName || wizArea <= 0}
                    className="px-5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold flex items-center gap-2 shadow disabled:opacity-50"
                  >
                    <span>Preview Cost Breakdown</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              /* Step 2: Preview & Confirm */
              previewData && (
                <div className="space-y-4 pt-4">
                  <div className="p-4 rounded-2xl bg-[#f8fbf9] border border-[#cfe2d5] space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">Total Estimated Cost:</span>
                      <span className="font-bold text-forest-950">
                        ₹{previewData.total_estimated_cost.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">Expected Total Yield:</span>
                      <span className="font-bold text-forest-950">
                        {previewData.expected_total_yield} {previewData.yield_unit}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">Expected Revenue (MSP / Mandi):</span>
                      <span className="font-bold text-emerald-800">
                        ₹{previewData.expected_revenue.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">Projected Profit:</span>
                      <span className="font-bold text-emerald-900">
                        ₹{previewData.expected_profit.toLocaleString('en-IN')} ({previewData.roi_percentage}%)
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-forest-600">Break-even Selling Price:</span>
                      <span className="font-bold text-forest-900">
                        ₹{previewData.break_even_price.toLocaleString('en-IN')} / {previewData.yield_unit}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-forest-500">
                    This will create {previewData.suggested_items.length} itemized line-items across all 8 expense categories (seeds, fertilizers, labour, machinery). You can edit quantities and prices after creation.
                  </p>

                  <div className="pt-2 flex justify-between items-center">
                    <button
                      onClick={() => setWizardStep(1)}
                      className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleGenerateBudget}
                      disabled={previewLoading}
                      className="px-5 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold shadow transition-colors"
                    >
                      {previewLoading ? 'Generating...' : 'Confirm & Save Budget Plan'}
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: ADD CUSTOM ITEM */}
      {/* ============================================================== */}
      {addItemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#cfe2d5] rounded-3xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-forest-100">
              <h3 className="font-bold text-forest-950 text-base">Add Item to {targetCategoryForNewItem.replace('_', ' ')}</h3>
              <button onClick={() => setAddItemModalOpen(false)} className="text-forest-400 hover:text-forest-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 pt-3">
              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Item Name *</label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. Extra weeding labour, Bio-fungicide spray"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Description (Optional)</label>
                <input
                  type="text"
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="Brief note or rationale"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Quantity</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newItemQty}
                    onChange={(e) => setNewItemQty(parseFloat(e.target.value) || 1)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Unit</label>
                  <input
                    type="text"
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                    placeholder="kg, hrs, mandays"
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Unit Price (₹)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Expense Notes</label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Optional invoice number, notes or warranty"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div className="p-3 bg-forest-50 rounded-xl text-xs flex justify-between items-center text-forest-800 font-bold">
                <span>Estimated Subtotal:</span>
                <span>₹{(newItemQty * newItemPrice).toLocaleString('en-IN')}</span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  onClick={() => setAddItemModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddCustomItem}
                  disabled={!newItemName.trim() || newItemPrice <= 0}
                  className="px-5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold shadow disabled:opacity-50"
                >
                  Add Line Item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: LOG ACTUAL EXPENSE */}
      {/* ============================================================== */}
      {addExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#cfe2d5] rounded-3xl p-6 max-w-lg w-full shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-forest-100">
              <h3 className="font-bold text-forest-950 text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-forest-700" />
                <span>Log Actual Field Expense</span>
              </h3>
              <button onClick={() => setAddExpenseModalOpen(false)} className="text-forest-400 hover:text-forest-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 pt-3">
              {/* Linked Budget Item */}
              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Link to Planned Item (Optional)</label>
                <select
                  value={expLinkedItemId}
                  onChange={(e) => {
                    setExpLinkedItemId(e.target.value);
                    const it = activeBudget?.items.find((item) => item.id === e.target.value);
                    if (it) {
                      setExpCategory(it.category);
                      setExpTitle(it.item_name);
                      setExpPrice(it.unit_price);
                      setExpUnit(it.unit);
                    }
                  }}
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                >
                  <option value="">-- General / Unlinked Expense --</option>
                  {activeBudget?.items.map((it) => (
                    <option key={it.id} value={it.id}>
                      [{it.category.replace('_', ' ').toUpperCase()}] {it.item_name} (Planned: ₹{it.estimated_cost})
                    </option>
                  ))}
                </select>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Expense Category *</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Item / Expense Title *</label>
                <input
                  type="text"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. 5 bags of Urea fertilizer, Diesel for tractor"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              {/* Date & Vendor */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Date *</label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Vendor / Supplier</label>
                  <input
                    type="text"
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                    placeholder="Shop or Trader name"
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              {/* Qty, Unit, Unit Price */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Qty</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={expQty}
                    onChange={(e) => setExpQty(parseFloat(e.target.value) || 1)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Unit</label>
                  <input
                    type="text"
                    value={expUnit}
                    onChange={(e) => setExpUnit(e.target.value)}
                    placeholder="bags, litres"
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Price (₹)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={expPrice}
                    onChange={(e) => setExpPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              {/* Payment Mode & Receipt */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Payment Mode</label>
                  <select
                    value={expPayMode}
                    onChange={(e) => setExpPayMode(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  >
                    <option value="upi">UPI / GPay / PhonePe</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer / NEFT</option>
                    <option value="credit">Credit / Khata</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Receipt File</label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setExpReceiptFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-forest-600 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:bg-forest-100 file:text-forest-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Expense Notes</label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Optional invoice number, notes or warranty"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div className="p-3 bg-forest-50 rounded-xl text-xs flex justify-between items-center text-forest-800 font-bold">
                <span>Total Amount Spent:</span>
                <span>₹{(expQty * expPrice).toLocaleString('en-IN')}</span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  onClick={() => setAddExpenseModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRecordExpense}
                  disabled={actionLoading || !expTitle.trim() || expPrice <= 0}
                  className="px-5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold shadow disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Record Expense'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: RECORD HARVEST BATCH */}
      {/* ============================================================== */}
      {addHarvestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#cfe2d5] rounded-3xl p-6 max-w-lg w-full shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-forest-100">
              <h3 className="font-bold text-forest-950 text-base flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-700" />
                <span>Log Harvest Production & Sale</span>
              </h3>
              <button onClick={() => setAddHarvestModalOpen(false)} className="text-forest-400 hover:text-forest-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Harvest Date *</label>
                  <input
                    type="date"
                    value={harDate}
                    onChange={(e) => setHarDate(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Crop Name *</label>
                  <input
                    type="text"
                    value={harCropName}
                    onChange={(e) => setHarCropName(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Quantity *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={harQty}
                    onChange={(e) => setHarQty(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Unit</label>
                  <select
                    value={harUnit}
                    onChange={(e) => setHarUnit(e.target.value)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  >
                    <option value="quintal">Quintal</option>
                    <option value="kg">Kg</option>
                    <option value="ton">Tonne</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Price / Unit (₹) *</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={harPrice}
                    onChange={(e) => setHarPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Buyer / Mandi Merchant</label>
                <input
                  type="text"
                  value={harBuyer}
                  onChange={(e) => setHarBuyer(e.target.value)}
                  placeholder="e.g. APMC Mandi, Local Wholesaler"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Transport Cost (₹)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={harTransport}
                    onChange={(e) => setHarTransport(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Weighing / Mandi Deductions</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={harOtherDeduct}
                    onChange={(e) => setHarOtherDeduct(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Harvest Notes</label>
                <input
                  type="text"
                  value={harNotes}
                  onChange={(e) => setHarNotes(e.target.value)}
                  placeholder="Optional mandi slip number or quality grade"
                  className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-sm text-forest-900"
                />
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl text-xs flex justify-between items-center text-emerald-900 font-bold">
                <span>Net Batch Revenue:</span>
                <span>₹{(harQty * harPrice - harTransport - harOtherDeduct).toLocaleString('en-IN')}</span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  onClick={() => setAddHarvestModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRecordHarvest}
                  disabled={actionLoading || !harCropName.trim() || harQty <= 0 || harPrice <= 0}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Record Harvest'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: APPROVE & LOCK BUDGET CONFIRMATION */}
      {/* ============================================================== */}
      {approveConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#cfe2d5] rounded-3xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-3 text-emerald-800 font-bold">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              <h3 className="text-base text-forest-950 font-bold">Approve & Lock Cultivation Budget</h3>
            </div>
            <p className="text-xs text-forest-600 mb-4 leading-relaxed">
              Approving this budget locks the total estimated cost as your approved benchmark (₹{activeBudget?.total_estimated_cost.toLocaleString('en-IN')}). A versioned snapshot revision will be preserved to track variances against your actual farm expenses.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-bold text-forest-800 uppercase mb-1">Approval Notes (Optional)</label>
              <textarea
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="e.g. Approved before monsoon sowing with seed dealer discount"
                rows={2}
                className="w-full bg-[#f8fbf9] border border-[#cfe2d5] rounded-xl px-3 py-2 text-xs text-forest-900"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setApproveConfirmModalOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-forest-600 hover:text-forest-800"
              >
                Cancel
              </button>
              <button
                onClick={handleApproveBudget}
                disabled={actionLoading}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow"
              >
                {actionLoading ? 'Locking...' : 'Yes, Approve Budget'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
