import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
  Store, Users, Package, MapPin, HandHeart, AlertTriangle, TrendingUp,
  DollarSign, Clock, Layers, QrCode, Plus, Search, ShieldCheck, ArrowRight,
  Settings, RefreshCw, BarChart2, CheckCircle2, Bookmark, UserPlus, Filter,
  Sun, Moon, Menu, X, ArrowLeft, LogOut, ExternalLink, ChevronRight, Edit3,
  Trash2, Check, UserCheck, AlertCircle, Eye, CornerDownRight, Tag, ChevronDown, Sparkles,
  UploadCloud, ImagePlus, Loader2, Wifi, Globe, MessageCircle, Phone, Mail, Save, Camera,
  Star, Images, GripVertical, ArrowUpDown, Crop, Palette, CreditCard, Receipt, Flame, Calendar
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import QRCodeModal from '../components/QRCodeModal';
import LocationBreadcrumb from '../components/LocationBreadcrumb';
import ImageCropperModal from '../components/ImageCropperModal';
import { removeImageBackground } from '../services/bgRemovalService';
import StorefrontThemeCustomizer from '../components/StorefrontThemeCustomizer';
import RequestStatusBadge from '../components/RequestStatusBadge';
import PosBillingView from '../components/PosBillingView';
import DueBillsModal from '../components/DueBillsModal';
import SubscriptionBillingTab from '../components/SubscriptionBillingTab';
import { TRIAL_DAYS, getCycleMeta } from '../utils/subscriptionPlans';
import { billingService } from '../services/billingService';

export default function AdminDashboard() {
  const { user, quickLoginAs, logout, switchShop } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('overview'); // overview, products, inventory, locations, queue, employees, reports, qr
  const [dashboardData, setDashboardData] = useState(null);
  const [overviewPeriod, setOverviewPeriod] = useState('today'); // 'today', 'week', 'month', 'custom'
  const [selectedCustomDate, setSelectedCustomDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isRefreshingDashboard, setIsRefreshingDashboard] = useState(false);
  const [showDueBillsModal, setShowDueBillsModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shop switching state
  const [allShops, setAllShops] = useState([]);
  const [showShopDropdown, setShowShopDropdown] = useState(false);

  // Toast Notification state
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const formatBillTime = (bill) => {
    if (bill?.created_at) {
      try {
        const d = new Date(bill.created_at);
        if (!isNaN(d.getTime())) {
          return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        }
      } catch (e) { }
    }
    return bill?.time_formatted || '';
  };

  // Section specific data
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [requestsList, setRequestsList] = useState([]);
  const [reportsData, setReportsData] = useState(null);
  const [shopSettings, setShopSettings] = useState(null);

  // Search & Filter states
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryStatusFilter, setInventoryStatusFilter] = useState('all');
  const [queueStatusFilter, setQueueStatusFilter] = useState('all');

  // MODAL STATES
  const [showQRModal, setShowQRModal] = useState(false);

  // Product Modals
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(null);

  // Product Form fields
  const [prodForm, setProdForm] = useState({
    name: '',
    brand: '',
    model: '',
    sku: '',
    price: '',
    cost: '',
    category_id: '',
    primary_location_id: '',
    initial_stock: 10,
    image_url: '',
    images: [],
    description: '',
    status: 'active',
  });
  const [newImageUrl, setNewImageUrl] = useState('');

  // Auto-generate description state inside product modal
  const [autoDescFeedback, setAutoDescFeedback] = useState('');
  const [previousDescription, setPreviousDescription] = useState('');
  const [autoDescStyle, setAutoDescStyle] = useState('engaging'); // 'engaging' | 'bullets' | 'concise'

  // Category quick creation state inside product modal
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('Tag');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Dedicated Category Manager Modal states
  const [showCategoryManagerModal, setShowCategoryManagerModal] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [catMgrForm, setCatMgrForm] = useState({ name: '', icon: 'Tag' });
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [draggedCategoryIndex, setDraggedCategoryIndex] = useState(null);
  const [dragOverCategoryIndex, setDragOverCategoryIndex] = useState(null);
  const [isReorderingCategories, setIsReorderingCategories] = useState(false);
  const categoryTouchCurrentIndexRef = React.useRef(null);

  // Product Image manual upload state
  const [imageUploadMode, setImageUploadMode] = useState('upload'); // 'upload' or 'url'
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showLiveCameraModal, setShowLiveCameraModal] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment'); // 'environment' or 'user'
  const [isCapturingLive, setIsCapturingLive] = useState(false);
  const [capturedCount, setCapturedCount] = useState(0);
  const [cameraFlash, setCameraFlash] = useState(false);
  const [removingBgIndex, setRemovingBgIndex] = useState(null);
  const liveVideoRef = React.useRef(null);
  const cameraStreamRef = React.useRef(null);

  // Image Cropper & Rotate Modal state (Supports products, store logo, etc.)
  const [cropperModal, setCropperModal] = useState({
    isOpen: false,
    imageSrc: '',
    type: 'product', // 'product' or 'logo'
    targetIndex: null, // null = new upload, number = existing index in prodForm.images
    originalFile: null,
    title: 'Crop & Rotate Product Image',
    aspectRatio: '1:1',
    circularCrop: false,
  });

  // Inventory Modals
  const [showAdjustStockModal, setShowAdjustStockModal] = useState(false);
  const [selectedInventoryItem, setSelectedInventoryItem] = useState(null);
  const [adjustQty, setAdjustQty] = useState(5);
  const [adjustType, setAdjustType] = useState('stock_in');
  const [adjustReason, setAdjustReason] = useState('');

  // Location Modals
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [deletingLocation, setDeletingLocation] = useState(null);
  const [locForm, setLocForm] = useState({
    floor_name: 'Ground Floor',
    section_name: 'Smartphones & Tablets',
    aisle_name: 'Aisle A1',
    rack_name: 'Rack 01',
    shelf_name: 'Shelf 01',
    position: 'Bay 1',
  });

  // Employee Modals
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [deletingEmployee, setDeletingEmployee] = useState(null);
  const [empForm, setEmpForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'staff',
    assigned_zone: 'Showroom Floor',
    password: 'password123',
    status: 'online',
  });

  // Store Settings Form state
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    tagline: '',
    description: '',
    logo_url: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
    landmark: '',
    opening_hours: '9:00 AM - 9:00 PM',
    brand_color: '#2563EB',
    theme_preset: 'midnight_blue',
    header_style: 'hero_banner',
    bill_tagline: '',
    bill_terms: '',
    card_style: 'modern',
    hero_title: '',
    hero_subtitle: '',
    hero_banner_image: '',
    banner_mode: 'clean_image', // 'clean_image' | 'overlay'
    hide_banner_text: false,
    is_open: true,
    whatsapp_number: '',
    action_button_mode: 'show_me', // 'show_me' | 'whatsapp' | 'both'
    action_button_show_me_label: 'SHOW ME',
    action_button_label: 'ORDER ON WHATSAPP',
    enable_advance_payment: false,
    advance_amount_type: 'fixed', // 'fixed' | 'percentage'
    advance_amount_value: 500,
    upi_id: '',
    upi_name: '',
    payment_qr_image: '',
    advance_payment_note: 'Pay advance token via UPI and share transaction reference / UTR on WhatsApp to confirm immediate floor hold.',
    wifi_ssid: '',
    wifi_password: '',
    announcement: '',
    exchange_policy: '7 Days Instant Showroom Exchange',
    auto_remove_bg: localStorage.getItem('ShopsFlow_auto_remove_bg') === 'true',
    show_brand_field: localStorage.getItem('ShopsFlow_show_brand_field') !== 'false',
    social_links: {
      instagram: '',
      facebook: '',
      twitter: '',
      youtube: '',
      website: '',
      linkedin: '',
    },
  });
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingPaymentQr, setIsUploadingPaymentQr] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [logoInputMode, setLogoInputMode] = useState('upload'); // 'upload' or 'url'
  const [settingsActiveTab, setSettingsActiveTab] = useState('identity'); // 'identity' | 'location' | 'contact' | 'theme' | 'actions' | 'billing' | 'subscription'
  const [subscriptionSummary, setSubscriptionSummary] = useState(null);
  const [showResetBillingModal, setShowResetBillingModal] = useState(false);
  const [resetBillingConfirmText, setResetBillingConfirmText] = useState('');
  const [isResettingBilling, setIsResettingBilling] = useState(false);

  const populateSettingsForm = (s) => {
    if (!s) return;
    const cps = s.customer_portal_settings || {};
    const sl = cps.social_links || {};
    const ad = cps.address_details || {};
    setSettingsForm({
      name: s.name || '',
      tagline: cps.tagline || '',
      description: s.description || '',
      logo_url: s.logo_url || '',
      phone: s.phone || '',
      email: s.email || '',
      address: s.address || '',
      city: cps.city || ad.city || '',
      state: cps.state || ad.state || '',
      postal_code: cps.postal_code || ad.postal_code || '',
      landmark: cps.landmark || ad.landmark || '',
      bill_tagline: s.bill_tagline || '',
      bill_terms: s.bill_terms || '',
      opening_hours: s.opening_hours || '9:00 AM - 9:00 PM',
      brand_color: s.brand_color || cps.brand_color || '#2563EB',
      theme_preset: cps.theme_preset || 'midnight_blue',
      header_style: cps.header_style || 'hero_banner',
      card_style: cps.card_style || 'modern',
      hero_title: cps.hero_title || '',
      hero_subtitle: cps.hero_subtitle || '',
      hero_banner_image: cps.hero_banner_image || '',
      banner_mode: cps.banner_mode || (cps.hero_banner_image ? 'clean_image' : 'overlay'),
      hide_banner_text: Boolean(cps.hide_banner_text),
      is_open: s.is_open !== false,
      whatsapp_number: cps.whatsapp_number || '',
      action_button_mode: cps.action_button_mode || 'show_me',
      action_button_show_me_label: cps.action_button_show_me_label || 'SHOW ME',
      action_button_label: cps.action_button_label || 'ORDER ON WHATSAPP',
      enable_advance_payment: Boolean(cps.enable_advance_payment),
      advance_amount_type: cps.advance_amount_type || 'fixed',
      advance_amount_value: cps.advance_amount_value !== undefined ? cps.advance_amount_value : 500,
      upi_id: cps.upi_id || '',
      upi_name: cps.upi_name || '',
      payment_qr_image: cps.payment_qr_image || '',
      advance_payment_note: cps.advance_payment_note || 'Pay advance token via UPI and share transaction reference / UTR on WhatsApp to confirm immediate floor hold.',
      wifi_ssid: cps.wifi_ssid || '',
      wifi_password: cps.wifi_password || '',
      announcement: cps.announcement || '',
      exchange_policy: cps.exchange_policy || '7 Days Instant Showroom Exchange',
      auto_remove_bg: cps.auto_remove_bg !== undefined
        ? Boolean(cps.auto_remove_bg)
        : (localStorage.getItem('ShopsFlow_auto_remove_bg') === 'true'),
      show_brand_field: cps.show_brand_field !== undefined
        ? Boolean(cps.show_brand_field)
        : (localStorage.getItem('ShopsFlow_show_brand_field') !== 'false'),
      social_links: {
        instagram: sl.instagram || '',
        facebook: sl.facebook || '',
        twitter: sl.twitter || '',
        youtube: sl.youtube || '',
        website: sl.website || '',
        linkedin: sl.linkedin || '',
      },
    });
  };

  // Current Active Shop details (Dynamic for newly onboarded or switched shops)
  const currentShop = user?.current_shop || dashboardData?.shop || {
    name: 'ABC Electronics',
    slug: 'abc-electronics',
    shop_type: 'electronics',
  };

  // Load Dashboard Overview Data
  const fetchDashboard = async (selectedPeriod = overviewPeriod, customDate = selectedCustomDate) => {
    try {
      const params = { period: selectedPeriod };
      if (selectedPeriod === 'custom' && customDate) {
        params.date = customDate;
      }
      const res = await adminService.getDashboard(params);
      if (res && res.data) {
        setDashboardData(res.data);
        if (res.data.shop) {
          populateSettingsForm(res.data.shop);
        }
      }
    } catch (err) {
      console.error('Failed to fetch dashboard overview:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePeriodChange = async (period, customDate = selectedCustomDate) => {
    setOverviewPeriod(period);
    if (period === 'custom' && customDate) {
      setSelectedCustomDate(customDate);
    }
    setIsRefreshingDashboard(true);
    await fetchDashboard(period, customDate);
    setIsRefreshingDashboard(false);
  };

  // Pre-load reference lists (categories & locations & employees & user's authorized shops)
  const preloadReferenceData = async () => {
    try {
      const [catRes, locRes, empRes, subRes] = await Promise.all([
        adminService.getCategories().catch(() => ({ data: [] })),
        adminService.getLocations().catch(() => ({ data: [] })),
        adminService.getEmployees().catch(() => ({ data: [] })),
        adminService.getSubscription().catch(() => null),
      ]);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
      setEmployees(empRes.data || []);
      if (subRes?.data) {
        setSubscriptionSummary(subRes.data);
      }

      const userShops = user?.role === 'super_admin'
        ? (user?.current_shop ? [user.current_shop] : [])
        : (user?.shops?.length ? user.shops : (user?.current_shop ? [user.current_shop] : []));
      setAllShops(userShops);
    } catch (err) {
      console.error('Error preloading references:', err);
    }
  };

  useEffect(() => {
    fetchDashboard();
    preloadReferenceData();
  }, [user?.current_shop_id]);

  // Fetch section-specific data when activeSection changes
  const loadSectionData = async () => {
    try {
      if (activeSection === 'products') {
        const res = await adminService.getProducts();
        setProducts(res.data?.data || []);
      } else if (activeSection === 'inventory') {
        const res = await adminService.getInventory();
        setInventoryItems(res.data?.inventory?.data || []);
      } else if (activeSection === 'locations') {
        const res = await adminService.getLocations();
        setLocations(res.data || []);
      } else if (activeSection === 'employees') {
        const res = await adminService.getEmployees();
        setEmployees(res.data || []);
      } else if (activeSection === 'queue') {
        const res = await adminService.getRequests();
        setRequestsList(res.data?.data || []);
      } else if (activeSection === 'reports') {
        const res = await adminService.getReports();
        setReportsData(res.data || null);
      } else if (activeSection === 'qr' || activeSection === 'settings') {
        const res = await adminService.getShopSettings();
        setShopSettings(res.data || null);
        if (res.data?.shop) {
          populateSettingsForm(res.data.shop);
        }
      }
    } catch (err) {
      console.error('Error loading section data:', err);
    }
  };

  useEffect(() => {
    loadSectionData();
  }, [activeSection, user?.current_shop_id]);

  const prevAdminReqIdsRef = React.useRef(null);
  const isAdminPollingRef = React.useRef(false);
  const playAdminChime = (isReservation = false) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      if (isReservation) {
        [587.33, 739.99, 880.00].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.12);
          gain.gain.setValueAtTime(0.2, now + idx * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.12);
          osc.stop(now + idx * 0.12 + 0.35);
        });
      } else {
        [523.25, 659.25].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.14);
          gain.gain.setValueAtTime(0.18, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 0.28);
        });
      }
    } catch (e) {
      console.log('Audio chime not permitted', e);
    }
  };

  // Real-time automatic background polling every 10 seconds for live requests queue & stats
  useEffect(() => {
    const interval = setInterval(async () => {
      // Pause polling if user switched tab or minimized browser to prevent server overload / 504 Gateway Timeouts
      if (typeof document !== 'undefined' && document.hidden) return;
      if (isAdminPollingRef.current) return;
      isAdminPollingRef.current = true;

      try {
        if (activeSection === 'queue') {
          const res = await adminService.getRequests();
          const newReqs = res.data?.data || [];
          if (prevAdminReqIdsRef.current) {
            const fresh = newReqs.filter((r) => !prevAdminReqIdsRef.current.has(r.id));
            if (fresh.length > 0) {
              const isRes = fresh.some((r) => r.request_type === 'reservation');
              playAdminChime(isRes);
              if (isRes) {
                showToast('🔖 New customer product reservation received!', 'success');
              } else {
                showToast('⚡ New customer showroom request received!', 'success');
              }
            }
          }
          prevAdminReqIdsRef.current = new Set(newReqs.map((r) => r.id));
          setRequestsList(newReqs);
        } else if (activeSection === 'overview') {
          const pollParams = { period: overviewPeriod };
          if (overviewPeriod === 'custom' && selectedCustomDate) {
            pollParams.date = selectedCustomDate;
          }
          const res = await adminService.getDashboard(pollParams);
          if (res?.data) setDashboardData(res.data);
        }
      } catch (e) {
        // silently ignore background polling errors
      } finally {
        isAdminPollingRef.current = false;
      }
    }, 10000);
    return () => {
      clearInterval(interval);
      isAdminPollingRef.current = false;
    };
  }, [activeSection]);

  // Handle switching active shop
  const handleSwitchStore = async (targetShopId) => {
    try {
      setShowShopDropdown(false);
      const res = await switchShop(targetShopId);
      if (res.success) {
        showToast(`Switched active store to "${res.current_shop?.name || 'Selected Shop'}".`);
        fetchDashboard();
        loadSectionData();
      } else {
        showToast(res.message || 'Could not switch shop.', 'error');
      }
    } catch (err) {
      showToast('Error switching shop.', 'error');
    }
  };

  // ==========================================
  // PRODUCTS CRUD HANDLERS
  // ==========================================
  const openCreateProductModal = () => {
    setEditingProduct(null);
    setShowNewCategoryInput(false);
    setNewCategoryName('');
    setNewCategoryIcon('Tag');
    setIsCreatingCategory(false);
    setImageUploadMode('upload');
    setIsUploadingImage(false);
    setNewImageUrl('');
    setProdForm({
      name: '',
      brand: '',
      model: '',
      sku: '',
      price: '',
      cost: '',
      category_id: categories.length > 0 ? categories[0].id : '',
      primary_location_id: locations.length > 0 ? locations[0].id : '',
      initial_stock: 10,
      image_url: '',
      images: [],
      description: '',
      status: 'active',
    });
    setShowProductModal(true);
  };

  const openEditProductModal = (product) => {
    setEditingProduct(product);
    setShowNewCategoryInput(false);
    setNewCategoryName('');
    setNewCategoryIcon('Tag');
    setIsCreatingCategory(false);
    setNewImageUrl('');

    // Extract existing product images
    const existingImages = (product.images && product.images.length > 0)
      ? product.images.map((img) => typeof img === 'string' ? img : (img.image_url || img.url)).filter(Boolean)
      : (product.primary_image?.image_url ? [product.primary_image.image_url] : (product.image_url ? [product.image_url] : []));

    setImageUploadMode('upload');
    setIsUploadingImage(false);
    setProdForm({
      name: product.name || '',
      brand: product.brand || '',
      model: product.model || '',
      sku: product.sku || '',
      price: product.price || '',
      cost: product.cost || '',
      category_id: product.category_id || (categories[0]?.id || ''),
      primary_location_id: product.primary_location_id || (locations[0]?.id || ''),
      initial_stock: product.total_available_stock || 10,
      image_url: existingImages[0] || '',
      images: existingImages,
      description: product.description || '',
      status: product.status || 'active',
    });
    setShowProductModal(true);
  };

  const handleQuickCreateCategory = async (e) => {
    e?.preventDefault();
    if (!newCategoryName.trim()) {
      showToast('Please enter a category name.', 'error');
      return;
    }
    setIsCreatingCategory(true);
    try {
      const res = await adminService.createCategory({
        name: newCategoryName.trim(),
        icon: newCategoryIcon || 'Tag',
      });
      const newCat = res.data;
      setCategories((prev) => [...prev, newCat]);
      setProdForm((prev) => ({ ...prev, category_id: newCat.id }));
      setNewCategoryName('');
      setShowNewCategoryInput(false);
      showToast(`Category "${newCat.name}" created and selected!`);
    } catch (err) {
      console.error('Failed to create category:', err);
      showToast(err.response?.data?.message || 'Failed to create category.', 'error');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleCreateCategoryFromManager = async (e) => {
    e?.preventDefault();
    if (!catMgrForm.name.trim()) {
      showToast('Please enter a category name.', 'error');
      return;
    }
    setIsSavingCategory(true);
    try {
      const res = await adminService.createCategory({
        name: catMgrForm.name.trim(),
        icon: catMgrForm.icon || 'Tag',
      });
      const newCat = res.data;
      setCategories((prev) => [...prev, newCat]);
      setCatMgrForm({ name: '', icon: 'Tag' });
      showToast(`Category "${newCat.name}" created for this shop!`);
    } catch (err) {
      console.error('Failed to create category:', err);
      showToast(err.response?.data?.message || 'Failed to create category.', 'error');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const persistCategoryOrder = async (newOrder) => {
    setCategories(newOrder);
    try {
      setIsReorderingCategories(true);
      await adminService.reorderCategories(newOrder.map((c) => c.id));
      showToast('Category arrangement updated! Showroom customers will see this order.', 'success');
    } catch (err) {
      console.error('Failed to reorder categories:', err);
      showToast('Failed to save category order.', 'error');
    } finally {
      setIsReorderingCategories(false);
    }
  };

  const handleMoveCategory = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= categories.length || fromIndex === toIndex) return;
    const updated = [...categories];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    persistCategoryOrder(updated);
  };

  const handleCategoryDragStart = (e, index) => {
    setDraggedCategoryIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', index.toString());
    } catch (_) { }
  };

  const handleCategoryDragEnter = (e, index) => {
    e.preventDefault();
    if (draggedCategoryIndex !== null && draggedCategoryIndex !== index) {
      setDragOverCategoryIndex(index);
    }
  };

  const handleCategoryDragEnd = () => {
    if (
      draggedCategoryIndex !== null &&
      dragOverCategoryIndex !== null &&
      draggedCategoryIndex !== dragOverCategoryIndex
    ) {
      handleMoveCategory(draggedCategoryIndex, dragOverCategoryIndex);
    }
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);
  };

  // Touch hold-and-drag for mobile & tablets
  const handleCategoryTouchStart = (e, index) => {
    if (e.target.closest('button')) return;
    categoryTouchCurrentIndexRef.current = index;
    setDraggedCategoryIndex(index);
  };

  const handleCategoryTouchMove = (e) => {
    if (categoryTouchCurrentIndexRef.current === null) return;
    if (e.cancelable) e.preventDefault();
    const touch = e.touches[0];
    const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
    const catCard = targetEl?.closest('[data-category-index]');
    if (catCard) {
      const hoverIndex = parseInt(catCard.getAttribute('data-category-index'), 10);
      if (!isNaN(hoverIndex) && hoverIndex !== categoryTouchCurrentIndexRef.current) {
        setDragOverCategoryIndex(hoverIndex);
      }
    }
  };

  const handleCategoryTouchEnd = () => {
    const fromIdx = categoryTouchCurrentIndexRef.current;
    if (fromIdx !== null && dragOverCategoryIndex !== null && fromIdx !== dragOverCategoryIndex) {
      handleMoveCategory(fromIdx, dragOverCategoryIndex);
    }
    categoryTouchCurrentIndexRef.current = null;
    setDraggedCategoryIndex(null);
    setDragOverCategoryIndex(null);
  };

  const confirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    setActionLoading(true);
    try {
      await adminService.deleteCategory(deletingCategory.id);
      showToast(`Category "${deletingCategory.name}" removed from your shop.`);
      setCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
      setProdForm((prev) => (String(prev.category_id) === String(deletingCategory.id) ? { ...prev, category_id: '' } : prev));
      setDeletingCategory(null);
      // Refresh products list in case any were in this category
      const res = await adminService.getProducts();
      setProducts(res.data?.data || []);
    } catch (err) {
      console.error('Failed to delete category:', err);
      showToast(err.response?.data?.message || 'Failed to remove category.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleFileUpload = async (e, skipCrop = false) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const validFiles = fileList.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      showToast('Please select valid image files (PNG, JPG, WEBP, GIF).', 'error');
      return;
    }

    const oversized = validFiles.some((f) => f.size > 10 * 1024 * 1024);
    if (oversized) {
      showToast('Each image file size must be less than 10MB.', 'error');
      return;
    }

    // Single file selected from gallery: open ImageCropperModal for crop & rotate (unless skipCrop is requested)
    if (validFiles.length === 1 && !skipCrop) {
      const processSingleFile = async () => {
        let fileToOpen = validFiles[0];
        if (settingsForm.auto_remove_bg) {
          showToast('AI auto-removing background...', 'info');
          try {
            const bgRes = await removeImageBackground(validFiles[0]);
            if (bgRes.success && bgRes.file) {
              fileToOpen = bgRes.file;
            }
          } catch (bgErr) {
            console.warn('Auto BG removal failed on single upload:', bgErr);
          }
        }
        const reader = new FileReader();
        reader.onload = (event) => {
          setCropperModal({
            isOpen: true,
            imageSrc: event.target.result,
            targetIndex: null,
            originalFile: fileToOpen,
            type: 'product',
            title: 'Crop & Rotate Product Image',
            aspectRatio: '1:1',
            circularCrop: false,
          });
        };
        reader.readAsDataURL(fileToOpen);
      };
      processSingleFile();
      if (e.target) e.target.value = '';
      return;
    }

    setIsUploadingImage(true);
    try {
      let filesToUpload = validFiles;
      if (settingsForm.auto_remove_bg) {
        showToast(`AI auto-removing backgrounds for ${validFiles.length} photo(s)...`, 'info');
        filesToUpload = await Promise.all(
          validFiles.map(async (file) => {
            try {
              const bgRes = await removeImageBackground(file);
              return (bgRes.success && bgRes.file) ? bgRes.file : file;
            } catch (err) {
              return file;
            }
          })
        );
      }
      const res = await adminService.uploadProductImages(filesToUpload);
      const uploadedList = res.data || [];
      const newUrls = uploadedList.map((item) => item.url).filter(Boolean);
      if (newUrls.length > 0) {
        setProdForm((prev) => {
          const nextImgs = [...(prev.images || []), ...newUrls];
          return {
            ...prev,
            image_url: prev.image_url || nextImgs[0],
            images: nextImgs,
          };
        });
        showToast(
          settingsForm.auto_remove_bg
            ? `${newUrls.length} photo(s) uploaded with background removed!`
            : `${newUrls.length} photos uploaded! Use Crop or BG buttons to adjust.`
        );
      }
    } catch (err) {
      console.error('Server upload failed, using local reader fallback:', err);
      let filesToFallback = validFiles;
      if (settingsForm.auto_remove_bg) {
        filesToFallback = await Promise.all(
          validFiles.map(async (file) => {
            try {
              const bgRes = await removeImageBackground(file);
              return (bgRes.success && bgRes.file) ? bgRes.file : file;
            } catch (err) {
              return file;
            }
          })
        );
      }
      const readPromises = filesToFallback.map((file) => new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve(event.target.result);
        reader.readAsDataURL(file);
      }));
      const base64List = await Promise.all(readPromises);
      setProdForm((prev) => {
        const nextImgs = [...(prev.images || []), ...base64List];
        return {
          ...prev,
          image_url: prev.image_url || nextImgs[0],
          images: nextImgs,
        };
      });
      showToast(`${filesToFallback.length} photo(s) loaded from device.`);
    } finally {
      setIsUploadingImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveCroppedImage = async ({ blob, file, previewUrl }) => {
    // Handling Store Logo crop
    if (cropperModal.type === 'logo') {
      setIsUploadingLogo(true);
      try {
        const res = await adminService.uploadShopLogo(file);
        const uploadedUrl = res.data?.url || previewUrl;
        setSettingsForm((prev) => ({ ...prev, logo_url: uploadedUrl }));
        if (dashboardData?.shop) {
          setDashboardData((prev) => ({
            ...prev,
            shop: { ...prev.shop, logo_url: uploadedUrl },
          }));
        }
        showToast('Store logo cropped & updated successfully!');
      } catch (err) {
        console.error('Failed to upload cropped logo, using local preview:', err);
        setSettingsForm((prev) => ({ ...prev, logo_url: previewUrl }));
        showToast('Logo preview updated. Save settings to apply.');
      } finally {
        setIsUploadingLogo(false);
        setCropperModal({ isOpen: false, imageSrc: '', targetIndex: null, originalFile: null, type: 'product' });
      }
      return;
    }

    // Handling Product Images crop
    setIsUploadingImage(true);
    try {
      const res = await adminService.uploadProductImage(file);
      const uploadedUrl = res.data?.url || previewUrl;

      if (cropperModal.targetIndex !== null) {
        // Replace existing image in prodForm.images
        setProdForm((prev) => {
          const updated = [...(prev.images || [])];
          updated[cropperModal.targetIndex] = uploadedUrl;
          return {
            ...prev,
            images: updated,
            image_url: cropperModal.targetIndex === 0 ? uploadedUrl : prev.image_url,
          };
        });
        showToast('Image cropped and rotated successfully!');
      } else {
        // Add as newly cropped photo
        setProdForm((prev) => {
          const nextImgs = [...(prev.images || []), uploadedUrl];
          return {
            ...prev,
            image_url: prev.image_url || uploadedUrl,
            images: nextImgs,
          };
        });
        showToast('Cropped product photo added!');
      }
    } catch (err) {
      console.error('Failed to upload cropped image to server, using local data URL:', err);
      if (cropperModal.targetIndex !== null) {
        setProdForm((prev) => {
          const updated = [...(prev.images || [])];
          updated[cropperModal.targetIndex] = previewUrl;
          return {
            ...prev,
            images: updated,
            image_url: cropperModal.targetIndex === 0 ? previewUrl : prev.image_url,
          };
        });
      } else {
        setProdForm((prev) => ({
          ...prev,
          image_url: prev.image_url || previewUrl,
          images: [...(prev.images || []), previewUrl],
        }));
      }
      showToast('Cropped photo applied!');
    } finally {
      setIsUploadingImage(false);
      setCropperModal({ isOpen: false, imageSrc: '', targetIndex: null, originalFile: null, type: 'product' });
    }
  };

  const handleSkipCrop = async () => {
    if (cropperModal.type === 'logo') {
      const file = cropperModal.originalFile;
      setCropperModal({ isOpen: false, imageSrc: '', targetIndex: null, originalFile: null, type: 'product' });
      if (!file) return;
      setIsUploadingLogo(true);
      try {
        const res = await adminService.uploadShopLogo(file);
        if (res.data?.url) {
          setSettingsForm((prev) => ({ ...prev, logo_url: res.data.url }));
          if (dashboardData?.shop) {
            setDashboardData((prev) => ({
              ...prev,
              shop: { ...prev.shop, logo_url: res.data.url },
            }));
          }
          showToast('Store logo uploaded successfully!');
        }
      } catch (err) {
        setSettingsForm((prev) => ({ ...prev, logo_url: cropperModal.imageSrc }));
      } finally {
        setIsUploadingLogo(false);
      }
      return;
    }
    const file = cropperModal.originalFile;
    setCropperModal({ isOpen: false, imageSrc: '', targetIndex: null, originalFile: null });
    setIsUploadingImage(true);
    try {
      const res = await adminService.uploadProductImage(file);
      if (res.data?.url) {
        const newUrl = res.data.url;
        setProdForm((prev) => {
          const nextImgs = [...(prev.images || []), newUrl];
          return {
            ...prev,
            image_url: prev.image_url || newUrl,
            images: nextImgs,
          };
        });
        showToast('Product photo uploaded successfully!');
      }
    } catch (err) {
      console.error('Failed to upload image:', err);
      setProdForm((prev) => {
        const nextImgs = [...(prev.images || []), cropperModal.imageSrc];
        return {
          ...prev,
          image_url: prev.image_url || cropperModal.imageSrc,
          images: nextImgs,
        };
      });
      showToast('Photo added from device.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleAddImageUrl = (e) => {
    e?.preventDefault();
    if (!newImageUrl.trim()) return;
    const url = newImageUrl.trim();
    setProdForm((prev) => {
      const nextImgs = [...(prev.images || []), url];
      return {
        ...prev,
        image_url: prev.image_url || url,
        images: nextImgs,
      };
    });
    setNewImageUrl('');
    showToast('Image URL added to product gallery.');
  };

  const handleRemoveImage = (indexToRemove) => {
    setProdForm((prev) => {
      const nextImgs = (prev.images || []).filter((_, idx) => idx !== indexToRemove);
      return {
        ...prev,
        image_url: nextImgs[0] || '',
        images: nextImgs,
      };
    });
  };

  const handleSetPrimaryImage = (indexToPrimary) => {
    setProdForm((prev) => {
      const curImgs = [...(prev.images || [])];
      if (indexToPrimary >= 0 && indexToPrimary < curImgs.length) {
        const [selected] = curImgs.splice(indexToPrimary, 1);
        const nextImgs = [selected, ...curImgs];
        return {
          ...prev,
          image_url: selected,
          images: nextImgs,
        };
      }
      return prev;
    });
    showToast('Cover photo updated.');
  };

  // Toggle Auto Remove Background setting & persist immediately to localStorage
  const toggleAutoRemoveBg = () => {
    setSettingsForm((prev) => {
      const nextVal = !prev.auto_remove_bg;
      localStorage.setItem('ShopsFlow_auto_remove_bg', String(nextVal));
      showToast(`Auto background removal ${nextVal ? 'enabled' : 'disabled'}`);
      return { ...prev, auto_remove_bg: nextVal };
    });
  };

  // Toggle Brand input visibility in Create/Edit Product modal
  const toggleShowBrandField = () => {
    setSettingsForm((prev) => {
      const nextVal = !(prev.show_brand_field !== false);
      localStorage.setItem('ShopsFlow_show_brand_field', String(nextVal));
      showToast(`Brand field ${nextVal ? 'shown' : 'hidden'} in product form`);
      return { ...prev, show_brand_field: nextVal };
    });
  };

  // 1-Click Manual Background Removal on any product thumbnail
  const handleManualRemoveBg = async (idx) => {
    const currentImg = prodForm.images[idx];
    if (!currentImg || removingBgIndex !== null) return;
    setRemovingBgIndex(idx);
    try {
      showToast('Removing image background with AI...', 'info');
      const res = await removeImageBackground(currentImg, {
        fileName: `product-nobg-${Date.now()}.png`,
      });
      if (!res.success || !res.file) {
        throw new Error(res.error || 'Failed to remove background');
      }

      // Try uploading clean cutout to server
      try {
        const uploadRes = await adminService.uploadProductImage(res.file);
        const newUrl = uploadRes.data?.url || res.url;
        setProdForm((prev) => {
          const updated = [...(prev.images || [])];
          updated[idx] = newUrl;
          return {
            ...prev,
            images: updated,
            image_url: idx === 0 ? newUrl : prev.image_url,
          };
        });
        showToast('Background removed successfully!');
      } catch (uploadErr) {
        console.warn('Server upload failed, using local URL preview:', uploadErr);
        setProdForm((prev) => {
          const updated = [...(prev.images || [])];
          updated[idx] = res.url;
          return {
            ...prev,
            images: updated,
            image_url: idx === 0 ? res.url : prev.image_url,
          };
        });
        showToast('Background removed (local preview)!');
      }
    } catch (err) {
      console.error('Manual BG removal error:', err);
      showToast('Background removal failed: ' + (err.message || 'Error'), 'error');
    } finally {
      setRemovingBgIndex(null);
    }
  };

  // ==========================================
  // LIVE CAMERA PRODUCT PHOTO HANDLERS
  // ==========================================
  const startLiveCamera = async (facing = 'environment') => {
    try {
      setShowLiveCameraModal(true);
      setCameraFacing(facing);
      setCapturedCount(0);
      setIsCapturingLive(false);

      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Camera stream is not supported in this browser. Please use the Click Pic button.', 'error');
        setShowLiveCameraModal(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      }).catch(async () => {
        return await navigator.mediaDevices.getUserMedia({ video: true });
      });
      cameraStreamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => { });
      }
    } catch (err) {
      console.error('Failed to open camera viewfinder:', err);
      showToast('Could not access camera. Please allow permissions or use Click Pic directly.', 'error');
      setShowLiveCameraModal(false);
    }
  };

  const stopLiveCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    setShowLiveCameraModal(false);
    setIsCapturingLive(false);
  };

  const switchLiveCamera = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    startLiveCamera(nextFacing);
  };

  const captureFromLiveCamera = () => {
    if (!liveVideoRef.current || isCapturingLive) return;
    const video = liveVideoRef.current;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;

    // 1:1 Square ratio to perfectly fit customer view product cards
    const squareSize = Math.min(vw, vh);
    const startX = Math.round((vw - squareSize) / 2);
    const startY = Math.round((vh - squareSize) / 2);

    const canvas = document.createElement('canvas');
    const outSize = Math.min(1400, squareSize);
    canvas.width = outSize;
    canvas.height = outSize;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw the center square portion of the video frame
    ctx.drawImage(
      video,
      startX, startY, squareSize, squareSize,
      0, 0, outSize, outSize
    );

    // Trigger visual shutter flash
    setCameraFlash(true);
    setTimeout(() => setCameraFlash(false), 160);
    setIsCapturingLive(true);

    canvas.toBlob(async (blob) => {
      if (!blob) {
        setIsCapturingLive(false);
        return;
      }
      let fileToUpload = new File([blob], `product-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });

      // Auto Background Removal if enabled by admin
      if (settingsForm.auto_remove_bg) {
        showToast('AI auto-removing background...', 'info');
        try {
          const bgRes = await removeImageBackground(blob, {
            fileName: `product-photo-nobg-${Date.now()}.png`,
          });
          if (bgRes.success && bgRes.file) {
            fileToUpload = bgRes.file;
          }
        } catch (bgErr) {
          console.warn('Auto BG removal failed on camera snap:', bgErr);
        }
      }

      try {
        // Upload directly without asking for crop!
        const res = await adminService.uploadProductImage(fileToUpload);
        const uploadedUrl = res.data?.url;
        if (uploadedUrl) {
          setProdForm((prev) => {
            const nextImgs = [...(prev.images || []), uploadedUrl];
            return {
              ...prev,
              image_url: prev.image_url || uploadedUrl,
              images: nextImgs,
            };
          });
          setCapturedCount((prev) => prev + 1);
          showToast(
            settingsForm.auto_remove_bg
              ? `Square photo added with background removed! (${(prodForm.images?.length || 0) + 1} total)`
              : `Square photo added to product! (${(prodForm.images?.length || 0) + 1} total)`
          );
        }
      } catch (err) {
        console.error('Direct camera photo upload failed, saving local preview:', err);
        const previewUrl = URL.createObjectURL(fileToUpload);
        setProdForm((prev) => {
          const nextImgs = [...(prev.images || []), previewUrl];
          return {
            ...prev,
            image_url: prev.image_url || previewUrl,
            images: nextImgs,
          };
        });
        setCapturedCount((prev) => prev + 1);
        showToast('Square photo added to product!');
      } finally {
        setIsCapturingLive(false);
      }
    }, 'image/jpeg', 0.92);
  };

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Smart Auto-Description Generator based on Name, Brand, Category, Price & Shelf Location
  const handleGenerateAutoDescription = (style = autoDescStyle) => {
    const name = prodForm.name?.trim() || '';
    const brand = prodForm.brand?.trim() || '';
    const catObj = categories.find((c) => String(c.id) === String(prodForm.category_id));
    const categoryName = catObj?.name || '';
    const priceNum = parseFloat(prodForm.price);
    const price = !isNaN(priceNum) && priceNum > 0 ? `₹${priceNum.toLocaleString('en-IN')}` : '';
    const sku = prodForm.sku?.trim() || '';
    const locObj = locations.find((l) => String(l.id) === String(prodForm.primary_location_id));
    const locName = locObj ? `${locObj.label}${locObj.position ? ` (Pos ${locObj.position})` : ''}` : '';

    if (!name && !brand) {
      setAutoDescFeedback('Enter Name or Brand first');
      setTimeout(() => setAutoDescFeedback(''), 2500);
      return;
    }

    // Save previous description for 1-click Undo capability
    if (prodForm.description && prodForm.description !== previousDescription) {
      setPreviousDescription(prodForm.description);
    }

    const displayName = name || `${brand} Item`;
    const brandPrefix = brand && !displayName.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ` : '';
    const fullProductName = `${brandPrefix}${displayName}`;

    // Category-tailored tone and vocabulary
    const catLower = categoryName.toLowerCase();
    let qualityWord = 'authentic quality and premium craftsmanship';
    let actionWord = 'daily workflows and modern lifestyle';

    if (catLower.includes('phone') || catLower.includes('mobile') || catLower.includes('electronic') || catLower.includes('gadget') || catLower.includes('laptop')) {
      qualityWord = 'cutting-edge technology and precision engineering';
      actionWord = 'seamless performance, reliability, and high productivity';
    } else if (catLower.includes('cloth') || catLower.includes('fashion') || catLower.includes('apparel') || catLower.includes('wear') || catLower.includes('shirt')) {
      qualityWord = 'tailored comfort, premium breathable materials, and contemporary styling';
      actionWord = 'effortless elegance, all-day comfort, and showroom appeal';
    } else if (catLower.includes('footwear') || catLower.includes('shoe') || catLower.includes('sneaker')) {
      qualityWord = 'ergonomic cushioning, durable grip, and trendsetting design';
      actionWord = 'comfort in every step and enduring wear';
    } else if (catLower.includes('grocer') || catLower.includes('food')) {
      qualityWord = 'freshness, superior purity, and trusted brand sourcing';
      actionWord = 'everyday household nourishment';
    } else if (catLower.includes('furniture') || catLower.includes('decor') || catLower.includes('home')) {
      qualityWord = 'sturdy construction, refined finish, and ergonomic aesthetics';
      actionWord = 'elevating your modern home or showroom space';
    }

    let generated = '';
    if (style === 'bullets') {
      const bullets = [];
      bullets.push(`• Product: ${fullProductName}`);
      if (brand) bullets.push(`• Brand: ${brand}`);
      if (categoryName) bullets.push(`• Category: ${categoryName}`);
      if (sku) bullets.push(`• SKU: ${sku}`);
      if (price) bullets.push(`• Retail Price: ${price} (All Inclusive)`);
      if (locName) bullets.push(`• Showroom Location: Available at ${locName}`);
      bullets.push(`• Key Highlights: Built with ${qualityWord} for ${actionWord}.`);
      bullets.push(`• Showroom Availability: Genuine in-store piece ready for live trial and immediate pickup.`);
      generated = bullets.join('\n');
    } else if (style === 'concise') {
      const parts = [];
      parts.push(`Authentic ${fullProductName}`);
      if (categoryName) parts.push(`in ${categoryName}`);
      parts.push(`featuring ${qualityWord}.`);
      if (locName) parts.push(`Available on showroom floor at ${locName}.`);
      else parts.push(`Available for live in-store demo.`);
      generated = parts.join(' ');
    } else {
      // Engaging showroom pitch (default)
      const sentences = [];
      if (categoryName) {
        sentences.push(`The ${fullProductName} is a premier selection in our ${categoryName} collection, built with ${qualityWord}.`);
      } else {
        sentences.push(`The ${fullProductName} is engineered with ${qualityWord} to elevate your ${actionWord}.`);
      }

      sentences.push(`Features reliable performance, genuine brand warranty, and exceptional attention to detail.`);

      if (locName && sku) {
        sentences.push(`Ready for live customer demonstration on our showroom floor at ${locName} (SKU: ${sku}).`);
      } else if (locName) {
        sentences.push(`Ready for live customer demonstration on our showroom floor at ${locName}.`);
      } else if (sku) {
        sentences.push(`In-store unit ready for inspection (SKU: ${sku}). Ask our floor staff for a live trial.`);
      } else {
        sentences.push(`Available for immediate floor demonstration and customer inspection.`);
      }
      generated = sentences.join(' ');
    }

    setAutoDescStyle(style);
    setProdForm((prev) => ({ ...prev, description: generated }));
    setAutoDescFeedback('Description Generated!');
    setTimeout(() => setAutoDescFeedback(''), 2500);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const imagesPayload = (prodForm.images && prodForm.images.length > 0)
        ? prodForm.images
        : (prodForm.image_url ? [prodForm.image_url] : []);

      const payload = {
        name: prodForm.name,
        brand: settingsForm.show_brand_field !== false ? prodForm.brand : (editingProduct ? editingProduct.brand : ''),
        model: prodForm.model,
        sku: prodForm.sku || undefined,
        price: parseFloat(prodForm.price),
        cost: prodForm.cost ? parseFloat(prodForm.cost) : undefined,
        category_id: prodForm.category_id ? parseInt(prodForm.category_id) : null,
        primary_location_id: prodForm.primary_location_id ? parseInt(prodForm.primary_location_id) : null,
        description: prodForm.description,
        image_url: imagesPayload[0] || undefined,
        images: imagesPayload,
        status: prodForm.status,
      };

      if (editingProduct) {
        await adminService.updateProduct(editingProduct.id, payload);
        showToast(`Product "${prodForm.name}" updated successfully!`);
      } else {
        payload.initial_stock = parseInt(prodForm.initial_stock) || 10;
        await adminService.createProduct(payload);
        showToast(`Product "${prodForm.name}" added to catalog!`);
      }

      setShowProductModal(false);
      setEditingProduct(null);
      const res = await adminService.getProducts();
      setProducts(res.data?.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to save product. Please verify fields.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    setActionLoading(true);
    try {
      await adminService.deleteProduct(deletingProduct.id);
      showToast(`Product "${deletingProduct.name}" removed from catalog.`);
      setDeletingProduct(null);
      const res = await adminService.getProducts();
      setProducts(res.data?.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to delete product.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // INVENTORY ADJUSTMENT HANDLER
  // ==========================================
  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!selectedInventoryItem) return;
    setActionLoading(true);
    try {
      await adminService.adjustStock({
        inventory_id: selectedInventoryItem.id,
        type: adjustType,
        quantity: parseInt(adjustQty),
        reason: adjustReason || 'Inventory management adjustment',
      });
      showToast(`Stock updated for ${selectedInventoryItem.product?.name || 'item'}.`);
      setShowAdjustStockModal(false);
      setSelectedInventoryItem(null);
      const res = await adminService.getInventory();
      setInventoryItems(res.data?.inventory?.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast('Could not adjust stock. Please check inputs.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // PHYSICAL LOCATIONS CRUD HANDLERS
  // ==========================================
  const openCreateLocationModal = () => {
    setEditingLocation(null);
    setLocForm({
      floor_name: 'Ground Floor',
      section_name: 'Main Section',
      aisle_name: 'Aisle A1',
      rack_name: 'Rack 01',
      shelf_name: 'Shelf 01',
      position: 'Bay 1',
    });
    setShowLocationModal(true);
  };

  const openEditLocationModal = (loc) => {
    setEditingLocation(loc);
    setLocForm({
      floor_name: loc.floor?.name || 'Ground Floor',
      section_name: loc.section?.name || 'Main Section',
      aisle_name: loc.aisle?.name || 'Aisle A1',
      rack_name: loc.rack?.name || 'Rack 01',
      shelf_name: loc.shelf?.name || 'Shelf 01',
      position: loc.position || '',
      label: loc.label || '',
    });
    setShowLocationModal(true);
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      if (editingLocation) {
        await adminService.updateLocation(editingLocation.id, {
          position: locForm.position,
          label: locForm.label || undefined,
        });
        showToast('Store location position updated.');
      } else {
        await adminService.createLocation({
          floor_name: locForm.floor_name,
          section_name: locForm.section_name,
          aisle_name: locForm.aisle_name,
          rack_name: locForm.rack_name,
          shelf_name: locForm.shelf_name,
          position: locForm.position,
        });
        showToast('New physical store location registered.');
      }
      setShowLocationModal(false);
      setEditingLocation(null);
      const res = await adminService.getLocations();
      setLocations(res.data || []);
    } catch (err) {
      console.error(err);
      showToast('Failed to save store location. Check field values.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmDeleteLocation = async () => {
    if (!deletingLocation) return;
    setActionLoading(true);
    try {
      await adminService.deleteLocation(deletingLocation.id);
      showToast(`Location "${deletingLocation.label}" removed.`);
      setDeletingLocation(null);
      const res = await adminService.getLocations();
      setLocations(res.data || []);
    } catch (err) {
      console.error(err);
      showToast('Could not delete location. Make sure no products are assigned here.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // STAFF & EMPLOYEES CRUD HANDLERS
  // ==========================================
  const openCreateEmployeeModal = () => {
    setEditingEmployee(null);
    setEmpForm({
      name: '',
      email: '',
      phone: '',
      role: 'staff',
      assigned_zone: 'Showroom Floor',
      password: 'password123',
      status: 'online',
    });
    setShowEmployeeModal(true);
  };

  const openEditEmployeeModal = (emp) => {
    setEditingEmployee(emp);
    setEmpForm({
      name: emp.name || '',
      email: emp.email || emp.user?.email || '',
      phone: emp.phone || emp.user?.phone || '',
      role: emp.role || 'staff',
      assigned_zone: emp.assigned_zone || 'Showroom Floor',
      status: emp.status || 'online',
    });
    setShowEmployeeModal(true);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      if (editingEmployee) {
        await adminService.updateEmployee(editingEmployee.id, {
          name: empForm.name,
          phone: empForm.phone,
          role: empForm.role,
          status: empForm.status,
          assigned_zone: empForm.assigned_zone,
        });
        showToast(`Staff member "${empForm.name}" updated successfully.`);
      } else {
        await adminService.createEmployee({
          name: empForm.name,
          email: empForm.email,
          phone: empForm.phone,
          role: empForm.role,
          assigned_zone: empForm.assigned_zone,
          password: empForm.password || 'password123',
        });
        showToast(`New staff member "${empForm.name}" added to roster!`);
      }
      setShowEmployeeModal(false);
      setEditingEmployee(null);
      const res = await adminService.getEmployees();
      setEmployees(res.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to save staff member. Ensure email is unique.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmDeleteEmployee = async () => {
    if (!deletingEmployee) return;
    setActionLoading(true);
    try {
      await adminService.deleteEmployee(deletingEmployee.id);
      showToast(`Staff member "${deletingEmployee.name}" removed.`);
      setDeletingEmployee(null);
      const res = await adminService.getEmployees();
      setEmployees(res.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast('Could not remove employee.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // LIVE QUEUE DISPATCH HANDLERS
  // ==========================================
  const handleAssignStaff = async (requestId, employeeId) => {
    if (!employeeId) return;
    try {
      await adminService.assignStaff(requestId, employeeId);
      showToast('Request dispatched to staff member.');
      const res = await adminService.getRequests();
      setRequestsList(res.data?.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast('Failed to assign staff.', 'error');
    }
  };

  const handleUpdateStatus = async (requestId, newStatus) => {
    try {
      await adminService.updateRequestStatus(requestId, newStatus);
      showToast(`Request status updated to ${newStatus.replace('_', ' ')}.`);
      const res = await adminService.getRequests();
      setRequestsList(res.data?.data || []);
      fetchDashboard();
    } catch (err) {
      console.error(err);
      showToast('Failed to update request status.', 'error');
    }
  };

  // ==========================================
  // STORE SETTINGS HANDLERS
  // ==========================================
  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP, SVG).', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Logo file size must be less than 10MB.', 'error');
      return;
    }

    // Open ImageCropperModal for crop & rotate
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCropperModal({
        isOpen: true,
        imageSrc: ev.target.result,
        type: 'logo',
        targetIndex: null,
        originalFile: file,
        title: 'Crop & Rotate Store Logo',
        aspectRatio: '1:1',
        circularCrop: false,
      });
    };
    reader.readAsDataURL(file);
    if (e.target) e.target.value = '';
  };

  const handlePaymentQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP).', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('QR code image size must be less than 8MB.', 'error');
      return;
    }

    setIsUploadingPaymentQr(true);
    try {
      const res = await adminService.uploadPaymentQr(file);
      const url = res.data?.url || res.url;
      if (url) {
        setSettingsForm((prev) => ({
          ...prev,
          payment_qr_image: url,
        }));
        showToast('Store payment QR code uploaded successfully!');
      } else {
        showToast('Failed to retrieve uploaded QR image URL.', 'error');
      }
    } catch (err) {
      console.error('Failed to upload payment QR:', err);
      showToast(err.response?.data?.message || 'Failed to upload QR code image.', 'error');
    } finally {
      setIsUploadingPaymentQr(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveStoreSettings = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!settingsForm.name.trim()) {
      showToast('Store name is required.', 'error');
      return;
    }

    setIsSavingSettings(true);
    try {
      const payload = {
        name: settingsForm.name.trim(),
        description: settingsForm.description,
        logo_url: settingsForm.logo_url,
        phone: settingsForm.phone,
        email: settingsForm.email,
        address: settingsForm.address,
        opening_hours: settingsForm.opening_hours,
        brand_color: settingsForm.brand_color,
        is_open: settingsForm.is_open,
        bill_tagline: settingsForm.bill_tagline,
        bill_terms: settingsForm.bill_terms,
        customer_portal_settings: {
          tagline: settingsForm.tagline,
          city: settingsForm.city,
          state: settingsForm.state,
          postal_code: settingsForm.postal_code,
          landmark: settingsForm.landmark,
          whatsapp_number: settingsForm.whatsapp_number,
          action_button_mode: settingsForm.action_button_mode || 'show_me',
          action_button_show_me_label: settingsForm.action_button_show_me_label || 'SHOW ME',
          action_button_label: settingsForm.action_button_label || 'ORDER ON WHATSAPP',
          enable_advance_payment: Boolean(settingsForm.enable_advance_payment),
          advance_amount_type: settingsForm.advance_amount_type || 'fixed',
          advance_amount_value: Number(settingsForm.advance_amount_value) || 0,
          upi_id: (settingsForm.upi_id || '').trim(),
          upi_name: (settingsForm.upi_name || '').trim(),
          payment_qr_image: settingsForm.payment_qr_image || '',
          advance_payment_note: settingsForm.advance_payment_note || '',
          wifi_ssid: settingsForm.wifi_ssid,
          wifi_password: settingsForm.wifi_password,
          announcement: settingsForm.announcement,
          exchange_policy: settingsForm.exchange_policy,
          auto_remove_bg: Boolean(settingsForm.auto_remove_bg),
          show_brand_field: settingsForm.show_brand_field !== false,
          social_links: settingsForm.social_links,
          theme_preset: settingsForm.theme_preset || 'midnight_blue',
          header_style: settingsForm.header_style || 'hero_banner',
          card_style: settingsForm.card_style || 'modern',
          hero_title: settingsForm.hero_title || '',
          hero_subtitle: settingsForm.hero_subtitle || '',
          hero_banner_image: settingsForm.hero_banner_image || '',
          banner_mode: settingsForm.banner_mode || 'clean_image',
          hide_banner_text: Boolean(settingsForm.hide_banner_text),
        },
      };

      localStorage.setItem('ShopsFlow_auto_remove_bg', String(settingsForm.auto_remove_bg));
      localStorage.setItem('ShopsFlow_show_brand_field', String(settingsForm.show_brand_field !== false));

      const res = await adminService.updateShopSettings(payload);
      if (res && (res.status === 'success' || res.data)) {
        showToast('Store settings & online presence saved successfully!');
        const updatedShop = res.data?.shop || res.data || payload;
        setShopSettings((prev) => ({ ...prev, shop: updatedShop }));
        if (dashboardData?.shop) {
          setDashboardData((prev) => ({
            ...prev,
            shop: { ...prev.shop, ...updatedShop },
          }));
        }
      }
    } catch (err) {
      console.error('Failed to save settings:', err);
      showToast(err.response?.data?.message || 'Failed to update store settings.', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleResetBilling = async () => {
    try {
      setIsResettingBilling(true);
      const res = await billingService.resetBillingData('admin');
      showToast(res.message || 'All billing data reset successfully! You can now start fresh from Bill #1.', 'success');
      setShowResetBillingModal(false);
      setResetBillingConfirmText('');
      loadSectionData();
    } catch (err) {
      console.error('Failed to reset billing data:', err);
      showToast(err.response?.data?.message || 'Failed to reset billing data. Please check permissions.', 'error');
    } finally {
      setIsResettingBilling(false);
    }
  };

  // Metrics
  const metrics = dashboardData?.metrics || {
    shoppers_count: 0,
    shoppers_all_time: 0,
    period_revenue: 0,
    period_bills_count: 0,
    average_bill_value: 0,
    total_units_sold: 0,
    cash_sales: 0,
    upi_sales: 0,
    card_sales: 0,
    all_time_revenue: 0,
    all_time_bills_count: 0,
    low_stock_count: 0,
    inventory_value: 0,
    active_requests: requestsList.filter((r) => ['waiting', 'assigned', 'in_progress'].includes(r.status)).length,
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: BarChart2 },
    ...(currentShop?.billing_enabled ? [{ id: 'billing', label: 'POS Billing & Memo', icon: Receipt, badge: 'POS' }] : [{ id: 'billing', label: 'POS Billing', icon: Receipt, locked: true }]),
    { id: 'products', label: 'Product Catalog', icon: Package, count: products.length },
    { id: 'inventory', label: 'Inventory & Moves', icon: Layers, count: metrics.low_stock_count > 0 ? metrics.low_stock_count : undefined },
    { id: 'locations', label: 'Store Layout', icon: MapPin, count: locations.length },
    { id: 'queue', label: 'Queue Dispatch', icon: HandHeart, count: metrics.active_requests },
    { id: 'employees', label: 'Staff Roster', icon: Users, count: employees.length },
    { id: 'reports', label: 'Analytics & Loss', icon: TrendingUp },
    { id: 'qr', label: 'Entrance Signage', icon: QrCode },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  // Filtered lists
  const filteredProducts = products.filter((p) => {
    const matchSearch =
      p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.brand?.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku?.toLowerCase().includes(productSearch.toLowerCase());
    const matchCategory =
      productCategoryFilter === 'all' || String(p.category_id) === String(productCategoryFilter);
    return matchSearch && matchCategory;
  });

  const filteredInventory = inventoryItems.filter((i) => {
    const matchSearch =
      i.product?.name?.toLowerCase().includes(inventorySearch.toLowerCase()) ||
      i.variant?.name?.toLowerCase().includes(inventorySearch.toLowerCase()) ||
      i.location?.label?.toLowerCase().includes(inventorySearch.toLowerCase());
    const matchStatus =
      inventoryStatusFilter === 'all' ||
      (inventoryStatusFilter === 'low_stock' && i.status === 'low_stock') ||
      (inventoryStatusFilter === 'in_stock' && i.status === 'in_stock');
    return matchSearch && matchStatus;
  });

  const filteredRequests = requestsList.filter((r) => {
    if (queueStatusFilter === 'all') return true;
    if (queueStatusFilter === 'waiting') return r.status === 'waiting';
    if (queueStatusFilter === 'reservations') return r.request_type === 'reservation';
    if (queueStatusFilter === 'in_progress')
      return ['assigned', 'in_progress', 'product_found', 'coming_to_you'].includes(r.status);
    if (queueStatusFilter === 'completed') return r.status === 'completed';
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09090B] text-slate-800 dark:text-zinc-100 flex flex-col md:flex-row font-sans transition-colors duration-200 relative">
      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed top-4 right-4 z-[9999] max-w-sm sm:max-w-md animate-fade-in">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border backdrop-blur-md text-xs font-bold ${toast.type === 'error'
                ? 'bg-rose-500/90 text-white border-rose-600/50 shadow-rose-500/20'
                : 'bg-emerald-600/95 text-white border-emerald-500/50 shadow-emerald-500/20'
              }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* DESKTOP SIDEBAR (Visible md and up) */}
      <aside className="hidden md:flex w-64 bg-white dark:bg-[#111113] border-r border-slate-200 dark:border-zinc-800 flex-shrink-0 flex-col justify-between p-4 min-h-screen sticky top-0">
        <div className="space-y-6">
          {/* Shop Header (Separate single-store view; switcher shown only for multi-store owners) */}
          {(() => {
            const canSwitchShops = user?.role !== 'super_admin' && allShops.length > 1;
            const headerContent = (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {currentShop?.logo_url ? (
                    <div className="w-10 h-10 rounded-2xl bg-white dark:bg-zinc-800 p-0.5 border border-slate-200 dark:border-zinc-700 shadow-sm shrink-0 overflow-hidden flex items-center justify-center">
                      <img src={currentShop.logo_url} alt={currentShop.name} className="w-full h-full object-contain rounded-xl" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center font-bold text-white shadow-md shadow-blue-500/25 shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white leading-tight truncate">
                      {currentShop.name}
                    </div>
                    <div className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>Admin Panel</span>
                    </div>
                  </div>
                </div>
                {canSwitchShops && (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white shrink-0 ml-1 transition-transform" />
                )}
              </>
            );

            return (
              <div className="relative">
                {canSwitchShops ? (
                  <button
                    type="button"
                    onClick={() => setShowShopDropdown(!showShopDropdown)}
                    className="w-full flex items-center justify-between p-2 rounded-2xl hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors text-left group"
                  >
                    {headerContent}
                  </button>
                ) : (
                  <div className="w-full flex items-center justify-between p-2 rounded-2xl text-left">
                    {headerContent}
                  </div>
                )}

                {/* Shop Switcher Popover (Only when owner genuinely owns multiple stores) */}
                {canSwitchShops && showShopDropdown && (
                  <div className="absolute left-0 top-full mt-1.5 w-64 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 shadow-2xl p-2 z-50 space-y-1 animate-fade-in">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 px-2 py-1">
                      Your Stores ({allShops.length})
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {allShops.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSwitchStore(s.id)}
                          className={`w-full p-2 rounded-xl text-left text-xs font-bold flex items-center justify-between transition-colors ${(user?.current_shop_id === s.id || currentShop.slug === s.slug)
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                              : 'hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300'
                            }`}
                        >
                          <span className="truncate">{s.name}</span>
                          {(user?.current_shop_id === s.id || currentShop.slug === s.slug) && (
                            <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800/80'
                    }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 dark:text-zinc-400'
                        }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full font-black uppercase tracking-wider shrink-0 ${isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.locked && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold uppercase tracking-wider shrink-0 ${isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-500/10 text-amber-500'
                        }`}
                    >
                      Locked
                    </span>
                  )}
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-slate-200 dark:border-zinc-800 space-y-2">
          {/* Plan & Subscription Trial Pill */}
          <button
            type="button"
            onClick={() => {
              setActiveSection('settings');
              setSettingsActiveTab('subscription');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-500/10 to-indigo-500/10 hover:from-blue-500/15 hover:to-indigo-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CreditCard className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span className="truncate">
                {subscriptionSummary?.subscription?.plan?.name || 'Plan'} •{' '}
                {subscriptionSummary?.is_trial
                  ? `${subscriptionSummary?.days_remaining ?? TRIAL_DAYS}d Trial`
                  : subscriptionSummary?.subscription
                    ? getCycleMeta(subscriptionSummary.subscription.billing_cycle).shortLabel
                    : `${TRIAL_DAYS}d Trial`}
              </span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors"
          >
            <div className="flex items-center gap-2">
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-500" />
              )}
              <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
            </div>
            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500">
              {isDark ? 'Dark' : 'Light'}
            </span>
          </button>

          {/* Super Admin Back Link (when Super Admin manages a specific store) */}
          {user?.role === 'super_admin' && (
            <Link
              to="/super-admin"
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 transition-colors"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Super Admin Portal</span>
              </div>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </Link>
          )}

          {/* Customer View Link pointing dynamically to this shop */}
          <a
            href={`/shop/${currentShop.slug}`}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors"
          >
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-blue-500" />
              <span>Customer Storefront</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </a>

          {/* User Info & Logout */}
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/60 flex items-center justify-between px-2">
            <div className="min-w-0 pr-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user?.name || 'Shop Owner'}
              </div>
              <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                {user?.email || 'owner@ShopsFlow.io'}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Logout"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP BAR & HORIZONTAL PILL NAVIGATION */}
      <div className="md:hidden sticky top-0 z-40 bg-white/95 dark:bg-[#111113]/95 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800">
        <div className="flex items-center justify-between px-4 py-3 sm:py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {currentShop?.logo_url ? (
              <div className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-800 p-1 border border-slate-200 dark:border-zinc-700 shadow-sm shrink-0 overflow-hidden flex items-center justify-center">
                <img src={currentShop.logo_url} alt={currentShop.name} className="w-full h-full object-contain rounded-lg" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center font-bold text-white shrink-0 shadow-sm">
                <Store className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {currentShop.name}
              </h1>
              <span className="text-xs text-blue-600 dark:text-blue-400 font-bold block">
                Shop Admin Panel
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Showroom / Customer View Link Icon */}
            {currentShop?.slug && (
              <Link
                to={`/shop/${currentShop.slug}`}
                className="p-2.5 rounded-xl text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                title="View Customer Showroom"
                aria-label="View Customer Showroom"
              >
                <Store className="w-5 h-5" />
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2.5 rounded-xl text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              aria-label="Toggle Theme"
            >
              {isDark ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-slate-600" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              aria-label="Open Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Pill Scroll */}
        <div className="flex items-center gap-2 px-3.5 py-2.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-zinc-800/60 bg-slate-50/70 dark:bg-zinc-950/40">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all shrink-0 ${isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full font-extrabold ${isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                      }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile Full Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 dark:border-zinc-800 bg-white/98 dark:bg-[#111113]/98 px-4 py-3.5 space-y-2.5 animate-fade-in shadow-xl">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 pb-1">
              Select Admin Section
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-xl text-sm font-bold text-left transition-all ${isActive
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
                      }`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            {currentShop?.slug && (
              <div className="pt-2">
                <Link
                  to={`/shop/${currentShop.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-sm font-bold border border-blue-200 dark:border-blue-900/40 hover:bg-blue-100 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Store className="w-4.5 h-4.5" />
                    <span>View Customer Showroom</span>
                  </div>
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            )}
            {user && (
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-sm text-slate-600 dark:text-zinc-400">
                <span className="truncate max-w-[200px]">User: <strong className="text-slate-900 dark:text-white font-semibold">{user.name}</strong></span>
                <button
                  type="button"
                  onClick={logout}
                  className="text-red-500 hover:text-red-600 dark:text-red-400 font-bold"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MAIN ADMIN CONTENT BODY */}
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 overflow-y-auto space-y-6 max-w-7xl">
        {/* ======================================================== */}
        {/* SECTION: POS BILLING & SALES MEMO PAD */}
        {/* ======================================================== */}
        {activeSection === 'billing' && (
          <div className="space-y-6 animate-fade-in">
            <PosBillingView
              shop={currentShop}
              role="admin"
            />
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 1: OVERVIEW DASHBOARD (SALES, CATEGORIES & SHOPPERS) */}
        {/* ======================================================== */}
        {activeSection === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            {/* Header Banner: Period Switcher & Quick Actions for Shop Owner */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                    Store Performance & Billing
                  </h2>
                  {isRefreshingDashboard && (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Real-time sales, category-wise demand & showroom QR visitors
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Daily, Weekly, Monthly Filter */}
                <div className="inline-flex p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl border border-slate-200/80 dark:border-zinc-700/80 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => handlePeriodChange('today')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${overviewPeriod === 'today'
                        ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-sm font-black'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePeriodChange('week')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${overviewPeriod === 'week'
                        ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-sm font-black'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePeriodChange('month')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${overviewPeriod === 'month'
                        ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-sm font-black'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    30 Days
                  </button>
                </div>

                {/* Specific Date Picker Selector (Datewise Data) */}
                <div
                  className={`flex items-center gap-1.5 p-1 rounded-xl border transition-all shrink-0 ${overviewPeriod === 'custom'
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 border-blue-500 shadow-xs'
                      : 'bg-slate-100 dark:bg-zinc-800/80 border-slate-200/80 dark:border-zinc-700/80 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePeriodChange('custom', selectedCustomDate)}
                    className={`px-2 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer transition-colors ${overviewPeriod === 'custom'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'hover:text-blue-600 dark:hover:text-white'
                      }`}
                    title="Filter dashboard overview by a specific date"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Pick Date:</span>
                  </button>

                  <input
                    type="date"
                    value={selectedCustomDate}
                    max={new Date().toISOString().split('T')[0]}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        setSelectedCustomDate(val);
                        handlePeriodChange('custom', val);
                      }
                    }}
                    className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-0.5 text-xs font-bold text-slate-800 dark:text-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Top Stat Cards:
                1. Today's Shoppers (QR scanned sessions & frontstore visits)
                2. Period Sales Revenue (₹)
                3. Bills Generated & Units Sold
                4. Payment Mode Split (Cash vs UPI)
                5. Customer Pending Dues / Udhaar (Click to View All Due Bills)
            */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {/* 1. Shoppers / Store Visitors */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 font-semibold">
                    {overviewPeriod === 'today' ? "Today's Shoppers" : `${dashboardData?.period_title || 'Period'} Shoppers`}
                  </span>
                  <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <QrCode className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {metrics.shoppers_count ?? 0}
                </div>
                <div className="text-[10px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 truncate">
                  <span>QR scanned & frontstore visits</span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 block truncate">
                  All-time visitors: {metrics.shoppers_all_time ?? 0}
                </span>
              </div>

              {/* 2. Total Sales Revenue */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 font-semibold">
                    {overviewPeriod === 'today' ? "Today's Sales Revenue" : `${dashboardData?.period_title || 'Period'} Sales`}
                  </span>
                  <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  ₹{Number(metrics.period_revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] sm:text-xs text-blue-600 dark:text-blue-400 font-bold block truncate">
                  Avg Bill Value: ₹{Number(metrics.average_bill_value || 0).toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 block truncate">
                  All-time: ₹{Number(metrics.all_time_revenue || 0).toLocaleString('en-IN')}
                </span>
              </div>

              {/* 3. Bills Generated & Units Sold */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 font-semibold">
                    Bills & Units Sold
                  </span>
                  <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                    <Receipt className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400">
                  {metrics.period_bills_count || 0} <span className="text-sm font-semibold text-slate-400">bills</span>
                </div>
                <div className="text-[10px] sm:text-xs text-slate-600 dark:text-zinc-300 font-semibold block truncate">
                  {metrics.total_units_sold || 0} total items sold
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 block truncate">
                  All-time: {metrics.all_time_bills_count || 0} bills
                </span>
              </div>

              {/* 4. Payment Collection Breakdown (Cash vs UPI) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 font-semibold">
                    Payment Mode Split
                  </span>
                  <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <CreditCard className="w-4 h-4" />
                  </span>
                </div>
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span> Cash:
                    </span>
                    <strong className="text-slate-900 dark:text-white font-extrabold">
                      ₹{Number(metrics.cash_sales || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span> UPI / QR:
                    </span>
                    <strong className="text-slate-900 dark:text-white font-extrabold">
                      ₹{Number(metrics.upi_sales || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 block truncate pt-0.5 border-t border-slate-100 dark:border-zinc-800">
                  Drawer Cash + Bank UPI reconciled
                </span>
              </div>

              {/* 5. Customer Pending Dues (Udhaar / Credit Ledger) */}
              <div
                onClick={() => setShowDueBillsModal(true)}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border-2 border-amber-300 dark:border-amber-700/60 shadow-sm space-y-1.5 cursor-pointer hover:shadow-md hover:border-amber-500 hover:scale-[1.01] active:scale-[0.99] transition-all col-span-2 lg:col-span-1"
                title="Click to view and manage all pending customer due bills"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] sm:text-xs text-amber-800 dark:text-amber-400 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Customer Due (Udhaar)</span>
                  </span>
                  <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
                  ₹{Number(metrics.total_due_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] sm:text-xs text-amber-700 dark:text-amber-400 font-bold flex items-center justify-between">
                  <span>
                    {metrics.due_bills_count || 0} unpaid {metrics.due_bills_count === 1 ? 'bill' : 'bills'}
                    {metrics.settled_due_bills_count > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-1">
                        • {metrics.settled_due_bills_count} settled
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 underline font-semibold">View All →</span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 block truncate">
                  Click to send reminders & collect dues
                </span>
              </div>
            </div>

            {/* Row 2: Sales by Category & Top Selling Items (from Billing) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {/* Sales by Category (Jeans, Shirt, Shoes, Trousers, etc.) */}
              <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Sales by Category</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-full">
                        {overviewPeriod === 'today' ? 'Today' : (dashboardData?.period_title || (overviewPeriod === 'week' ? 'Past 7 Days' : 'Past 30 Days'))}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Breakdown across Jeans, Shirts, Shoes, Trousers, Kurtas & Accessories
                    </p>
                  </div>
                  <Tag className="w-4 h-4 text-slate-400" />
                </div>

                {dashboardData?.category_sales && dashboardData.category_sales.length > 0 ? (
                  <div className="space-y-3 pt-1">
                    {dashboardData.category_sales.map((cat, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400"></span>
                            <span className="font-bold text-slate-900 dark:text-white">{cat.category}</span>
                            <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                              ({cat.units_sold} {cat.units_sold === 1 ? 'item' : 'items'} sold)
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-black text-slate-900 dark:text-white">
                              ₹{Number(cat.revenue).toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-zinc-500 ml-1.5">
                              {cat.percentage}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full"
                            style={{ width: `${Math.max(6, Math.min(100, cat.percentage))}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400 dark:text-zinc-500 space-y-2">
                    <Package className="w-8 h-8 mx-auto opacity-40" />
                    <p>No category billing transactions recorded for {dashboardData?.period_title || 'this period'} yet.</p>
                  </div>
                )}
              </div>

              {/* Top Selling Items (from Billing Data) */}
              <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Top Selling Items</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full">
                        From Billing Data
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Fastest-moving items generating maximum revenue
                    </p>
                  </div>
                  <Flame className="w-4 h-4 text-amber-500" />
                </div>

                {dashboardData?.top_selling_items && dashboardData.top_selling_items.length > 0 ? (
                  <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {dashboardData.top_selling_items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-blue-500/30 transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${idx === 0 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-extrabold' :
                              idx === 1 ? 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300' :
                                idx === 2 ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400' :
                                  'bg-slate-100 dark:bg-zinc-800/60 text-slate-400'
                            }`}>
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {item.name}
                            </h4>
                            <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-medium">
                              {item.category}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                            {item.units_sold} {item.units_sold === 1 ? 'pc' : 'pcs'} sold
                          </div>
                          <div className="text-[11px] font-bold text-slate-800 dark:text-zinc-200">
                            ₹{Number(item.total_revenue).toLocaleString('en-IN')}
                          </div>
                          {item.available_stock !== null && (
                            <span
                              className={`text-[9px] font-semibold block ${item.available_stock <= 5
                                  ? 'text-amber-600 dark:text-amber-400 font-bold'
                                  : 'text-slate-400 dark:text-zinc-500'
                                }`}
                            >
                              {item.available_stock} in stock
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400 dark:text-zinc-500 space-y-2">
                    <Package className="w-8 h-8 mx-auto opacity-40" />
                    <p>No billing transactions found for {dashboardData?.period_title || 'this period'}.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Row 3: Sales Timeline Chart & Recent Bills */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {/* Sales Trend Chart (Hourly for Today, Daily for Week/Month) */}
              <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {(overviewPeriod === 'today' || overviewPeriod === 'custom') ? `Sales & Counter Pace (${dashboardData?.period_title || 'Today'})` : 'Sales Trend by Day'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {(overviewPeriod === 'today' || overviewPeriod === 'custom') ? 'Track counter billing pace through the day' : 'Revenue and bill volume trend'}
                    </p>
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold px-2.5 py-1 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
                    {dashboardData?.peak_label || 'Live Traffic'}
                  </span>
                </div>

                <div className="h-60 sm:h-64 w-full pt-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dashboardData?.timeline_chart || []}
                      margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272A' : '#E2E8F0'} />
                      <XAxis dataKey="time_label" stroke={isDark ? '#71717A' : '#94A3B8'} fontSize={10} />
                      <YAxis stroke={isDark ? '#71717A' : '#94A3B8'} fontSize={10} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? '#18181B' : '#FFFFFF',
                          borderColor: isDark ? '#3F3F46' : '#CBD5E1',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: isDark ? '#FFFFFF' : '#0F172A',
                          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
                        }}
                        formatter={(val, name) => [
                          name === 'sales' ? `₹${Number(val).toLocaleString('en-IN')}` : `${val} bills`,
                          name === 'sales' ? 'Revenue' : 'Bills Generated'
                        ]}
                      />
                      <Bar dataKey="sales" name="sales" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Live Recent Bills Feed (Shop Owner Need) */}
              <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>Live Invoices & Counter Bills</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Latest transactions issued at POS counter
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('billing')}
                    className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline"
                  >
                    Open POS Register →
                  </button>
                </div>

                {dashboardData?.recent_bills && dashboardData.recent_bills.length > 0 ? (
                  <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                    {dashboardData.recent_bills.map((bill) => (
                      <div
                        key={bill.id}
                        className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-xs text-slate-900 dark:text-white">
                              Bill {bill.bill_number}
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${bill.payment_method === 'upi'
                                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                : bill.payment_method === 'partial'
                                  ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              }`}>
                              {bill.payment_method}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {bill.customer_name} • {bill.items_count} {bill.items_count === 1 ? 'item' : 'items'}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs font-black text-slate-900 dark:text-white">
                            ₹{Number(bill.total_amount).toLocaleString('en-IN')}
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium">
                            {formatBillTime(bill)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                    No bills generated yet today.
                  </div>
                )}

                {/* Low Stock Quick Banner */}
                {dashboardData?.low_stock_products && dashboardData.low_stock_products.length > 0 && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-2 mt-2">
                    <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 font-bold min-w-0">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {dashboardData.low_stock_products.length} products running low in store stock
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('inventory')}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold shrink-0 transition-colors"
                    >
                      Restock Now
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 2: PRODUCT MANAGEMENT (FULL REAL CRUD) */}
        {/* ======================================================== */}
        {activeSection === 'products' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Product Catalog</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                    {filteredProducts.length} {filteredProducts.length !== products.length ? `of ${products.length} items` : 'items'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Manage showroom products, prices, barcodes, physical shelf locations, edit, and delete
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowCategoryManagerModal(true)}
                  className="flex-1 sm:flex-none px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  title="Manage and remove categories"
                >
                  <Tag className="w-3.5 h-3.5 text-blue-500" />
                  <span>Categories ({categories.length})</span>
                </button>

                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search products by name, brand, or SKU..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs px-3 py-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Categories ({categories.length}) • {products.length} Products</option>
                  {categories.map((cat) => {
                    const count = products.filter((p) => String(p.category_id) === String(cat.id)).length;
                    return (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} ({count})
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={async () => {
                    const res = await adminService.getProducts();
                    setProducts(res.data?.data || []);
                    showToast('Product list refreshed.');
                  }}
                  title="Refresh Products"
                  className="p-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Mobile Cards (Visible < sm) */}
            <div className="grid grid-cols-1 gap-3 sm:hidden">
              {filteredProducts.length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                  No products found matching your search.
                </div>
              ) : (
                filteredProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={
                          p.primary_image?.image_url ||
                          'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=100&q=80'
                        }
                        alt=""
                        className="w-14 h-14 object-cover rounded-xl border border-slate-200 dark:border-zinc-700 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {p.name}
                          </h4>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${p.status === 'active'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                              }`}
                          >
                            {p.status || 'active'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {p.brand} • {p.category?.name || 'General'}
                        </div>
                        <div className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
                          ₹{parseFloat(p.price || 0).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 truncate max-w-[160px]">
                        {p.location ? p.location.formatted_path || p.location.label : 'Unassigned'}
                      </span>
                      <span
                        className={`font-bold ${(p.total_available_stock ?? p.inventory?.[0]?.available_quantity ?? 10) <= 3
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                      >
                        {p.total_available_stock ?? p.inventory?.[0]?.available_quantity ?? 10} in stock
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                      <button
                        type="button"
                        onClick={() => openEditProductModal(p)}
                        className="py-1.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingProduct(p)}
                        className="py-1.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table (Visible >= sm) */}
            <div className="hidden sm:block bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-slate-50 dark:bg-zinc-900/80 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
                    <tr>
                      <th className="p-3.5">Product</th>
                      <th className="p-3.5">Brand / Category</th>
                      <th className="p-3.5">Price</th>
                      <th className="p-3.5">Shelf Location</th>
                      <th className="p-3.5">Stock</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-zinc-400">
                          No products found. Click "Add New Product" to list one.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => (
                        <tr
                          key={p.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="p-3.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  p.primary_image?.image_url ||
                                  'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=100&q=80'
                                }
                                alt=""
                                className="w-9 h-9 object-cover rounded-lg border border-slate-200 dark:border-zinc-700 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                                  {p.name}
                                </div>
                                <div className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                                  SKU: {p.sku || 'N/A'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5">
                            <div className="text-slate-800 dark:text-zinc-300 font-medium">{p.brand}</div>
                            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                              {p.category?.name || 'General'}
                            </div>
                          </td>
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                            ₹{parseFloat(p.price || 0).toFixed(2)}
                          </td>
                          <td className="p-3.5">
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 truncate max-w-[150px] inline-block">
                              {p.location ? p.location.formatted_path || p.location.label : 'Unassigned'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`font-semibold ${(p.total_available_stock ?? p.inventory?.[0]?.available_quantity ?? 10) <= 3
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                            >
                              {p.total_available_stock ?? p.inventory?.[0]?.available_quantity ?? 10} units
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${p.status === 'active'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                                }`}
                            >
                              {p.status || 'active'}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                title="Edit Product"
                                className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingProduct(p)}
                                title="Delete Product"
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 3: INVENTORY & STOCK ADJUSTMENT */}
        {/* ======================================================== */}
        {activeSection === 'inventory' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Showroom Inventory Management
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Track physical shelf quantities, record stock-ins, transfers, and damaged item write-offs
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await adminService.getInventory();
                  setInventoryItems(res.data?.inventory?.data || []);
                  showToast('Inventory reloaded.');
                }}
                className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh Stock
              </button>
            </div>

            {/* Search & Stock Status Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search inventory items, variants, or locations..."
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInventoryStatusFilter('all')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${inventoryStatusFilter === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                    }`}
                >
                  All ({inventoryItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryStatusFilter('low_stock')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${inventoryStatusFilter === 'low_stock'
                      ? 'bg-amber-600 text-white'
                      : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                    }`}
                >
                  Low Stock
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryStatusFilter('in_stock')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${inventoryStatusFilter === 'in_stock'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                    }`}
                >
                  Healthy Stock
                </button>
              </div>
            </div>

            {/* Mobile View */}
            <div className="grid grid-cols-1 gap-3 sm:hidden">
              {filteredInventory.length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                  No inventory records match your criteria.
                </div>
              ) : (
                filteredInventory.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white">
                          {inv.product?.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {inv.variant ? inv.variant.name : 'Standard Item'}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${inv.status === 'low_stock'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          }`}
                      >
                        {inv.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="font-mono text-[10px] text-slate-500 dark:text-zinc-400 truncate max-w-[180px]">
                        {inv.location ? inv.location.formatted_path || inv.location.label : 'Floor display'}
                      </span>
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {inv.available_quantity} available
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInventoryItem(inv);
                        setShowAdjustStockModal(true);
                      }}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl transition-colors border border-slate-200 dark:border-zinc-700 flex items-center justify-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Adjust Stock / Write-off
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[650px]">
                  <thead className="bg-slate-50 dark:bg-zinc-900/80 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
                    <tr>
                      <th className="p-3.5">Item</th>
                      <th className="p-3.5">Variant</th>
                      <th className="p-3.5">Location</th>
                      <th className="p-3.5">Available Stock</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {filteredInventory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-zinc-400">
                          No inventory items found.
                        </td>
                      </tr>
                    ) : (
                      filteredInventory.map((inv) => (
                        <tr
                          key={inv.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                            {inv.product?.name}
                          </td>
                          <td className="p-3.5 text-slate-600 dark:text-zinc-300">
                            {inv.variant ? inv.variant.name : 'Standard'}
                          </td>
                          <td className="p-3.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                            {inv.location ? inv.location.formatted_path || inv.location.label : 'Floor display'}
                          </td>
                          <td className="p-3.5 font-extrabold text-slate-900 dark:text-white">
                            {inv.available_quantity} units
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${inv.status === 'low_stock'
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                }`}
                            >
                              {inv.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedInventoryItem(inv);
                                setShowAdjustStockModal(true);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-blue-600 dark:text-blue-400 text-xs font-bold transition-colors border border-slate-200 dark:border-zinc-700"
                            >
                              Adjust Stock
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 4: PHYSICAL STORE LOCATIONS (FULL REAL CRUD) */}
        {/* ======================================================== */}
        {activeSection === 'locations' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Physical Store Locations & Layout
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Micro-location hierarchy: Floor → Section → Aisle → Rack → Shelf → Position
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateLocationModal}
                className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 transition-all"
              >
                <Plus className="w-4 h-4" />
                Add Micro-Location
              </button>
            </div>

            {/* Location Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {locations.length === 0 ? (
                <div className="col-span-full p-8 text-center bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                  No store locations registered yet. Click "Add Micro-Location" to build your store map.
                </div>
              ) : (
                locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white px-2.5 py-1 rounded bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700">
                        {loc.label}
                      </span>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full">
                        Pos {loc.position}
                      </span>
                    </div>

                    <LocationBreadcrumb location={loc} showTitle={false} variant="horizontal" />

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800/80 text-xs">
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {loc.floor?.name || 'Main Floor'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditLocationModal(loc)}
                          title="Edit Position"
                          className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingLocation(loc)}
                          title="Delete Location"
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 5: LIVE QUEUE DISPATCH (WORKING REAL ACTIONS) */}
        {/* ======================================================== */}
        {activeSection === 'queue' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Live Showroom Queue & Dispatcher
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Real-time customer requests across physical store floors. Auto-refreshes live.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await adminService.getRequests();
                  setRequestsList(res.data?.data || []);
                  showToast('Queue refreshed.');
                }}
                className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh Queue
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setQueueStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${queueStatusFilter === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                  }`}
              >
                All Requests ({requestsList.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueStatusFilter('waiting')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${queueStatusFilter === 'waiting'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                  }`}
              >
                Waiting for Staff
              </button>
              <button
                type="button"
                onClick={() => setQueueStatusFilter('reservations')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${queueStatusFilter === 'reservations'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                  }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Reservations ({requestsList.filter(r => r.request_type === 'reservation').length})
              </button>
              <button
                type="button"
                onClick={() => setQueueStatusFilter('in_progress')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${queueStatusFilter === 'in_progress'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                  }`}
              >
                In Progress
              </button>
              <button
                type="button"
                onClick={() => setQueueStatusFilter('completed')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${queueStatusFilter === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                  }`}
              >
                Completed
              </button>
            </div>

            {/* Requests List */}
            <div className="space-y-3">
              {filteredRequests.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400 bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800">
                  No requests matching this filter right now.
                </div>
              ) : (
                filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className={`p-4 rounded-2xl bg-white dark:bg-[#18181B] border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${req.request_type === 'reservation'
                        ? 'border-purple-500/40 hover:border-purple-500/70'
                        : 'border-slate-200 dark:border-zinc-800'
                      }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {req.request_number}
                        </span>
                        {req.request_type === 'reservation' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                            <Bookmark className="w-3 h-3" />
                            IN-STORE RESERVATION
                          </span>
                        )}
                        <RequestStatusBadge status={req.status} size="sm" />
                        <span
                          className={`text-[10px] uppercase font-extrabold px-2 py-0.5 rounded ${req.priority === 'urgent'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              : req.priority === 'high'
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                            }`}
                        >
                          {req.priority}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {req.items?.[0]?.product?.name || 'Store Assistance'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400">
                        Customer: <strong className="text-slate-700 dark:text-zinc-300">{req.customer_session?.customer_name || req.customer_session?.customer_code || 'Guest'}</strong>
                        {req.customer_session?.phone_number && ` (📞 ${req.customer_session.phone_number})`}
                        {req.items?.[0]?.variant_description && ` • ${req.items[0].variant_description}`}
                        {req.items?.[0]?.location?.label && ` • Location: ${req.items[0].location.label}`}
                      </div>
                    </div>

                    {/* Dispatch & Status Action Controls */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-zinc-800">
                      {/* Assign Staff Dropdown */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium whitespace-nowrap">
                          Assign:
                        </label>
                        <select
                          value={req.assigned_employee_id || ''}
                          onChange={(e) => handleAssignStaff(req.id, e.target.value)}
                          className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 text-xs px-2.5 py-1.5 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.name} ({emp.status})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Status Dropdown */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium whitespace-nowrap">
                          Status:
                        </label>
                        <select
                          value={req.status}
                          onChange={(e) => handleUpdateStatus(req.id, e.target.value)}
                          className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 text-xs px-2.5 py-1.5 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="waiting">Waiting</option>
                          <option value="assigned">Assigned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="product_found">Product Found</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 6: STORE EMPLOYEES & STAFF ROSTER (REAL CRUD) */}
        {/* ======================================================== */}
        {activeSection === 'employees' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Store Employee Roster
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Manage floor staff roles, shift tracking, active request limits, add, edit, or remove staff
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateEmployeeModal}
                className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 transition-all"
              >
                <UserPlus className="w-4 h-4" />
                Add Staff Member
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {employees.length === 0 ? (
                <div className="col-span-full p-8 text-center bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
                  No staff members listed yet.
                </div>
              ) : (
                employees.map((emp) => (
                  <div
                    key={emp.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold flex items-center justify-center">
                          {emp.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                            {emp.name}
                          </h4>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                            {emp.employee_code}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${emp.status === 'online'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : emp.status === 'busy'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                              : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-300 dark:border-zinc-700'
                          }`}
                      >
                        {emp.status}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Role: <strong className="text-slate-800 dark:text-zinc-200">{emp.role}</strong>
                      </p>
                      <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5">
                        Zone: {emp.assigned_zone || 'Showroom Floor'}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate">
                        {emp.email || emp.user?.email || 'No email registered'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex justify-between text-xs text-slate-500 dark:text-zinc-400">
                      <span>
                        Requests: <strong className="text-slate-900 dark:text-white">{emp.total_requests_completed ?? 0}</strong>
                      </span>
                      <span>
                        Active: <strong className="text-blue-600 dark:text-blue-400">{emp.active_requests_count ?? 0}</strong>
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                      <button
                        type="button"
                        onClick={() => openEditEmployeeModal(emp)}
                        className="py-1.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingEmployee(emp)}
                        className="py-1.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 7: REPORTS & DEMAND LOSS */}
        {/* ======================================================== */}
        {activeSection === 'reports' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Retail Demand & Efficiency Analytics
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Understand what shoppers requested and prevent lost showroom sales
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
                <span className="text-xs text-slate-500 dark:text-zinc-400">Busiest Hour</span>
                <div className="text-xl font-bold text-slate-900 dark:text-white">5:00 PM - 6:30 PM</div>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                  Add 2 staff during this window
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
                <span className="text-xs text-slate-500 dark:text-zinc-400">Avg In-Store Response</span>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">3.8 minutes</div>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                  Target SLA: under 5 minutes
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
                <span className="text-xs text-slate-500 dark:text-zinc-400">Most Demanded Section</span>
                <div className="text-xl font-bold text-blue-600 dark:text-blue-400">Showroom Aisle A1</div>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">62% of requests</span>
              </div>
            </div>

            {/* Missed Demand Analysis */}
            <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                Potential Lost Revenue (High Customer Demand vs Low Physical Stock)
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Shoppers repeatedly asked for these items, but stock was critically low or 0:
              </p>

              <div className="space-y-2 pt-1">
                <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      MacBook Air M4 (Starlight 16GB)
                    </span>
                    <span className="text-slate-500 dark:text-zinc-400 block text-[11px]">
                      84 requests • Only 2 physical units available
                    </span>
                  </div>
                  <span className="font-bold text-red-500 dark:text-red-400">Risk: ~₹4,200 in lost demand</span>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      iPhone 17 Pro (Deep Blue 512GB)
                    </span>
                    <span className="text-slate-500 dark:text-zinc-400 block text-[11px]">
                      135 requests • Only 1 physical unit available
                    </span>
                  </div>
                  <span className="font-bold text-red-500 dark:text-red-400">Risk: ~₹8,900 in lost demand</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 8: ENTRANCE QR SIGNAGE */}
        {/* ======================================================== */}
        {activeSection === 'qr' && (
          <div className="space-y-4 sm:space-y-6 animate-fade-in max-w-xl">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Store Entrance QR Code
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Print and place this QR signage at your physical shop entrance or table displays
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 text-center">
              <button
                type="button"
                onClick={() => setShowQRModal(true)}
                className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xs font-bold shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 mx-auto transition-all"
              >
                <QrCode className="w-4 h-4" />
                Preview & Print Shop Entrance Signage
              </button>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                Points to: <strong>{window.location.origin}/shop/{currentShop.slug}</strong>
              </p>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 9: STORE SETTINGS & BRAND EXPERIENCE STUDIO */}
        {/* ======================================================== */}
        {activeSection === 'settings' && (
          <div className="space-y-6 animate-fade-in max-w-6xl pb-12">
            {/* EXECUTIVE STUDIO COMMAND BANNER */}
            <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-[#0B0F19] to-[#161B2E] border border-slate-800 shadow-2xl text-white">
              {/* Decorative Ambient Lighting Gradients */}
              <div className="absolute -top-24 -right-24 w-80 h-80 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-20 -left-20 w-72 h-72 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute top-1/2 left-1/3 w-60 h-60 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  {/* Top Tier Badge & Status Beacon */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-white/10 text-blue-200 border border-white/15 backdrop-blur-md">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>ShopsFlow Retail OS • Brand Studio</span>
                    </span>

                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold backdrop-blur-md border ${settingsForm.is_open
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}>
                      <span className={`w-2 h-2 rounded-full ${settingsForm.is_open ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                      <span>{settingsForm.is_open ? 'Showroom Online & Active' : 'Showroom Operating Private'}</span>
                    </span>
                  </div>

                  {/* Main Title & Tagline */}
                  <div>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black font-display tracking-tight text-white">
                      Store Experience & Visual Branding
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300/90 font-medium leading-relaxed mt-1.5">
                      Orchestrate your customer-facing digital showroom. Tailor high-end color schemes, manage your verified logo vault, set in-store floor coordinates, and curate VIP guest perks.
                    </p>
                  </div>

                  {/* Quick Metadata Capsule */}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl font-medium">
                      <Store className="w-3.5 h-3.5 text-blue-400" />
                      <span className="text-slate-400">Store:</span>
                      <strong className="text-white font-bold">{settingsForm.name || currentShop.name}</strong>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl font-mono text-[11px]">
                      <Globe className="w-3 h-3 text-indigo-400" />
                      <span className="text-slate-400">Domain:</span>
                      <span className="text-blue-300 font-semibold">{currentShop.slug}.shopsflow.in</span>
                    </div>
                  </div>
                </div>

                {/* Header Action CTA Buttons */}
                <div className="flex flex-row sm:flex-col lg:flex-row items-center gap-3 shrink-0">
                  <a
                    href={`/shop/${currentShop.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 sm:flex-none px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all border border-white/15 backdrop-blur-md shadow-lg shadow-black/20 group cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-400 group-hover:rotate-45 transition-transform" />
                    <span>Showroom</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleSaveStoreSettings}
                    disabled={isSavingSettings}
                    className="flex-1 sm:flex-none px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 hover:from-blue-500 hover:to-indigo-500 active:scale-95 text-white font-black text-xs sm:text-sm shadow-xl shadow-blue-600/30 border border-blue-400/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingSettings ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{isSavingSettings ? 'Publishing...' : 'Publish'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* EXECUTIVE SEGMENTED STUDIO DOCK */}
            <div className="p-1.5 rounded-2xl bg-slate-200/60 dark:bg-zinc-900/90 border border-slate-300/60 dark:border-zinc-800/80 backdrop-blur-xl shadow-sm flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">

              <button
                type="button"
                onClick={() => setSettingsActiveTab('identity')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'identity'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'identity'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 scale-105'
                    : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                  }`}>
                  <Store className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-xs tracking-tight block truncate">Brand Identity & Logo</span>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    Name, logo vault, bio & AI engine
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('location')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'location'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'location'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 scale-105'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  }`}>
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-xs tracking-tight block truncate">Floor Location & Routing</span>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    Physical aisle, floor unit & landmark
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('contact')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'contact'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'contact'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25 scale-105'
                    : 'bg-purple-500/15 text-purple-600 dark:text-purple-400'
                  }`}>
                  <Wifi className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-xs tracking-tight block truncate">Guest Desk, Wi-Fi & Perks</span>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    Concierge desk, socials & guest Wi-Fi
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('theme')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'theme'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'theme'
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 scale-105'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}>
                  <Palette className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs tracking-tight truncate">Theme Studio & Simulator</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-amber-400 text-slate-950">
                      NEW
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    Palettes, hero layouts & device preview
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('actions')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'actions'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'actions'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 scale-105'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  }`}>
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs tracking-tight truncate">WhatsApp & Action Button</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-500 text-white">
                      HOT
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    SHOW ME / WhatsApp, UPI QR & Advance
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('billing')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'billing'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'billing'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 scale-105'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}>
                  <Receipt className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs tracking-tight truncate">Billing & Reset Data</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-rose-500 text-white">
                      FRESH
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    Invoice memos & fresh counter reset
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSettingsActiveTab('subscription')}
                className={`flex-1 min-w-[210px] p-2.5 rounded-xl text-left transition-all flex items-center gap-3 cursor-pointer ${settingsActiveTab === 'subscription'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200/80 dark:border-zinc-700/80'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-zinc-800/40'
                  }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${settingsActiveTab === 'subscription'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 scale-105'
                    : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                  }`}>
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs tracking-tight truncate">Plan & Checkout</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-blue-600 text-white">
                      3M/6M/1Y
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 block truncate">
                    35-day trial & 3/6/12M plan billing
                  </span>
                </div>
              </button>

            </div>

            {/* TAB CONTENT PANELS */}
            {settingsActiveTab === 'subscription' ? (
              <SubscriptionBillingTab
                showToast={showToast}
                onSubscriptionUpdated={setSubscriptionSummary}
              />
            ) : (
              <form onSubmit={handleSaveStoreSettings} className="space-y-6">
                {/* TAB 1: FRONTSTORE THEME & BRANDING STUDIO */}
                {settingsActiveTab === 'theme' && (
                  <StorefrontThemeCustomizer
                    settingsForm={settingsForm}
                    setSettingsForm={setSettingsForm}
                    shopSlug={currentShop.slug}
                    isSaving={isSavingSettings}
                    onSave={handleSaveStoreSettings}
                  />
                )}

                {/* TAB 2: BRAND IDENTITY & LOGO VAULT */}
                {settingsActiveTab === 'identity' && (
                  <div className="space-y-6 animate-fade-in">
                    {/* CARD 1: OFFICIAL LOGO VAULT */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <Store className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Official Logo Vault & Brand Icon
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Rendered across your digital showroom header, customer staff alert cards, and shelf QR codes.
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800 self-start sm:self-auto">
                          Customer-Facing Asset
                        </span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        {/* Left: Dual Preview Studio */}
                        <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 flex flex-col items-center text-center space-y-4">
                          <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider">
                            Live Render Preview
                          </span>

                          {/* Dual Mode Preview Tiles */}
                          <div className="flex items-center gap-4">
                            {/* Light Background Check */}
                            <div className="space-y-1.5 text-center">
                              <div className="w-24 h-24 rounded-2xl bg-white border-2 border-slate-200 shadow-md p-2 flex items-center justify-center overflow-hidden relative group">
                                {settingsForm.logo_url ? (
                                  <img
                                    src={settingsForm.logo_url}
                                    alt="Store Logo Light Preview"
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-2xl">
                                    {settingsForm.name ? settingsForm.name.charAt(0).toUpperCase() : 'S'}
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-slate-500">Light Mode</span>
                            </div>

                            {/* Dark Background Check */}
                            <div className="space-y-1.5 text-center">
                              <div className="w-24 h-24 rounded-2xl bg-[#09090B] border-2 border-zinc-800 shadow-md p-2 flex items-center justify-center overflow-hidden relative group">
                                {settingsForm.logo_url ? (
                                  <img
                                    src={settingsForm.logo_url}
                                    alt="Store Logo Dark Preview"
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-2xl">
                                    {settingsForm.name ? settingsForm.name.charAt(0).toUpperCase() : 'S'}
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-slate-500">Dark Mode</span>
                            </div>
                          </div>

                          <div className="space-y-1 w-full">
                            <p className="text-xs font-black text-slate-800 dark:text-zinc-200 truncate">
                              {settingsForm.name || 'Store Name'}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Square 1:1 format recommended for crisp customer presentation
                            </p>
                          </div>

                          {settingsForm.logo_url && (
                            <div className="flex items-center gap-2 pt-1 border-t border-slate-200 dark:border-zinc-800 w-full justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setCropperModal({
                                    isOpen: true,
                                    imageSrc: settingsForm.logo_url,
                                    type: 'logo',
                                    targetIndex: null,
                                    originalFile: null,
                                    title: 'Crop & Reframe Store Logo',
                                    aspectRatio: '1:1',
                                    circularCrop: false,
                                  });
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-1.5 transition-colors cursor-pointer"
                                title="Crop and reframe store logo"
                              >
                                <Crop className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <span className="text-slate-300 dark:text-zinc-700">·</span>
                              <button
                                type="button"
                                onClick={() => setSettingsForm({ ...settingsForm, logo_url: '' })}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Right: Upload Dropzone & Direct URL Switcher */}
                        <div className="lg:col-span-7 space-y-4">
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 w-fit">
                            <button
                              type="button"
                              onClick={() => setLogoInputMode('upload')}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${logoInputMode === 'upload'
                                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400'
                                }`}
                            >
                              Upload File Directly
                            </button>
                            <button
                              type="button"
                              onClick={() => setLogoInputMode('url')}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${logoInputMode === 'url'
                                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400'
                                }`}
                            >
                              Provide Image Link URL
                            </button>
                          </div>

                          {logoInputMode === 'upload' ? (
                            <div className="relative border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-3xl p-6 sm:p-8 text-center bg-slate-50/50 dark:bg-zinc-900/30 hover:bg-blue-50/20 dark:hover:bg-blue-950/10 transition-all cursor-pointer group">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleLogoUpload}
                                disabled={isUploadingLogo}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                              <div className="flex flex-col items-center justify-center space-y-2 pointer-events-none">
                                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                                  {isUploadingLogo ? (
                                    <Loader2 className="w-6 h-6 animate-spin" />
                                  ) : (
                                    <UploadCloud className="w-6 h-6" />
                                  )}
                                </div>
                                <span className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                                  {isUploadingLogo ? 'Uploading logo to studio vault...' : 'Click or drop logo image here'}
                                </span>
                                <p className="text-xs text-slate-400 max-w-sm">
                                  High-res PNG with transparent background recommended. SVG, JPG, WebP also supported up to 10MB.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                                Direct Web Image Link
                              </label>
                              <input
                                type="url"
                                placeholder="https://yourbrand.com/assets/logo.png"
                                value={settingsForm.logo_url}
                                onChange={(e) => setSettingsForm({ ...settingsForm, logo_url: e.target.value })}
                                className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              />
                              <span className="text-[11px] text-slate-400 block">
                                Paste an HTTPS link to your hosted brand logo image.
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: STORE NAMING & SHOWROOM NARRATIVE */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                            Store Narrative & Brand Identity
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            Configure how your store introduces itself in headers, search results, and customer invites.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Store / Showroom Name *</span>
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold">Required</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Apex Flagship Audio & Tech"
                            value={settingsForm.name}
                            onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Brand Tagline / Showroom Motto
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Curated Audiophile Excellence & Guided In-Store Trials"
                            value={settingsForm.tagline}
                            onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Showroom Bio & Brand Narrative</span>
                            <span className="text-[10px] text-slate-400">Appears in showroom header and footer</span>
                          </label>
                          <textarea
                            rows={3}
                            placeholder="Introduce your retail space, signature specialties, or private floor consultation experience..."
                            value={settingsForm.description}
                            onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3.5 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium leading-relaxed focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* CARD 3: OPERATING ENGINE & AI PROCESSING */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Operating Status Engine */}
                      <div className="p-6 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${settingsForm.is_open ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                              Physical Store Operating Status
                            </h4>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                            When open, customers inside your store can scan shelf QR codes and alert floor staff. When paused, inquiries are queued for next opening.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, is_open: !settingsForm.is_open })}
                          className={`w-full py-3 px-4 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${settingsForm.is_open
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25'
                              : 'bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/25'
                            }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                          <span>{settingsForm.is_open ? 'Showroom Open to Public (Active)' : 'Showroom Operating Private (Paused)'}</span>
                        </button>
                      </div>

                      {/* AI Background Removal Studio Engine */}
                      <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-500/10 via-indigo-500/10 to-blue-500/10 border border-purple-200/80 dark:border-purple-900/50 shadow-xl shadow-purple-500/5 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                              <Sparkles className="w-3.5 h-3.5" />
                            </div>
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                              AI Instant Product Cutout Studio
                            </h4>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-purple-600 text-white">
                              AI
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                            Automatically isolate products from distracting showroom background photos taken on smartphones into clean, high-end catalog cutouts.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={toggleAutoRemoveBg}
                          className={`w-full py-3 px-4 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${settingsForm.auto_remove_bg
                              ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/25 ring-2 ring-purple-400/40'
                              : 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700'
                            }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${settingsForm.auto_remove_bg ? 'bg-white animate-pulse' : 'bg-slate-400'}`} />
                          <span>{settingsForm.auto_remove_bg ? 'Auto AI Cutout: Enabled' : 'Auto AI Cutout: Disabled'}</span>
                        </button>
                      </div>

                      {/* General Product Form Setting: Show / Hide Brand Input */}
                      <div className="p-6 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                              <Tag className="w-3.5 h-3.5" />
                            </div>
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                              Product Form: Brand Name Field
                            </h4>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                            Show or hide the Brand Name input box when creating or editing products. Click Save Changes to sync across all devices.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={toggleShowBrandField}
                          className={`shrink-0 py-2.5 px-4 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${settingsForm.show_brand_field !== false
                              ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20'
                              : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700'
                            }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${settingsForm.show_brand_field !== false ? 'bg-white' : 'bg-slate-400'}`} />
                          <span>{settingsForm.show_brand_field !== false ? 'Brand Field: Shown' : 'Brand Field: Hidden'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: FLOOR LOCATION & ROUTING */}
                {settingsActiveTab === 'location' && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Showroom Coordinates & Floor Micro-Routing
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Guide customers straight to your showroom door and specific floor sections in commercial complexes.
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                          In-Store Navigation
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Showroom Street Address *</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Primary Location</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Unit 402, Level 4, Silicon Galleria, 100 Feet Road"
                            value={settingsForm.address}
                            onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Floor / Mall Wing / Landmark Routing
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Ground Floor, Directly Opposite East Atrium Escalator"
                            value={settingsForm.landmark}
                            onChange={(e) => setSettingsForm({ ...settingsForm, landmark: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                          <span className="text-[10px] text-slate-400">
                            Crucial for shoppers navigating large shopping malls or tech parks.
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            City
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Bengaluru"
                            value={settingsForm.city}
                            onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            State / Province
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Karnataka"
                            value={settingsForm.state}
                            onChange={(e) => setSettingsForm({ ...settingsForm, state: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Postal / PIN Code
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 560038"
                            value={settingsForm.postal_code}
                            onChange={(e) => setSettingsForm({ ...settingsForm, postal_code: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Showroom Navigation Card Preview */}
                      <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                            Customer View Preview:
                          </span>
                          <p className="text-xs text-emerald-800 dark:text-emerald-300">
                            {settingsForm.address || 'Street Address'}, {settingsForm.landmark ? `(${settingsForm.landmark})` : ''} {settingsForm.city ? `· ${settingsForm.city}` : ''} {settingsForm.postal_code}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: GUEST DESK, WI-FI & PERKS */}
                {settingsActiveTab === 'contact' && (
                  <div className="space-y-6 animate-fade-in">
                    {/* CARD 1: DIRECT CONCIERGE & DESK */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <Phone className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Customer Concierge & Support Desk
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Establish immediate contact touchpoints for in-store shoppers and remote inquiries.
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800 self-start sm:self-auto">
                          Direct Channels
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Showroom Desk Phone
                          </label>
                          <input
                            type="text"
                            placeholder="+91 98765 43210"
                            value={settingsForm.phone}
                            onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>WhatsApp Business Desk</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">1-Tap Connect</span>
                          </label>
                          <input
                            type="text"
                            placeholder="+91 98765 43210"
                            value={settingsForm.whatsapp_number}
                            onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                          <span className="text-[10px] text-slate-400">
                            Renders a dedicated floating WhatsApp button on customer digital showroom.
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Store Support Email
                          </label>
                          <input
                            type="email"
                            placeholder="concierge@yourbrand.com"
                            value={settingsForm.email}
                            onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Verified Operating Hours
                          </label>
                          <input
                            type="text"
                            placeholder="Mon - Sat: 10:00 AM - 9:30 PM | Sun: 11:00 AM - 8:00 PM"
                            value={settingsForm.opening_hours}
                            onChange={(e) => setSettingsForm({ ...settingsForm, opening_hours: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: VIP SHOPPER WI-FI & ANNOUNCEMENT AMENITIES */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <Wifi className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                            In-Store Wi-Fi Concierge & Shopper Ribbon
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            Provide complimentary high-speed connectivity to guests browsing your physical catalog.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Showroom Wi-Fi Network Name (SSID)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Apex_VIP_Guest"
                            value={settingsForm.wifi_ssid}
                            onChange={(e) => setSettingsForm({ ...settingsForm, wifi_ssid: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Wi-Fi Security Key / Password
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Welcome2026 (Leave blank for open network)"
                            value={settingsForm.wifi_password}
                            onChange={(e) => setSettingsForm({ ...settingsForm, wifi_password: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Live Customer Announcement Ribbon</span>
                            <span className="text-[10px] text-amber-500 font-bold">Top Ticker Ribbon</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 🎉 Grand Festival: 10% instant bundle discount when you ask floor staff!"
                            value={settingsForm.announcement}
                            onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                            Showroom Exchange & Warranty Commitment
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 7 Days Hassle-Free In-Store Replacement on all electronics"
                            value={settingsForm.exchange_policy}
                            onChange={(e) => setSettingsForm({ ...settingsForm, exchange_policy: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* CARD 3: SOCIAL MEDIA & BRAND PROFILES */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="w-9 h-9 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center">
                          <Globe className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                            Brand Social Ecosystem
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            Connected channels displayed in your digital showroom footer for social trust.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-pink-500/10 text-pink-600 flex items-center justify-center text-xs">📸</span>
                            <span>Instagram</span>
                          </label>
                          <input
                            type="text"
                            placeholder="@yourbrand"
                            value={settingsForm.social_links.instagram}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, instagram: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-pink-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center text-xs">📘</span>
                            <span>Facebook</span>
                          </label>
                          <input
                            type="text"
                            placeholder="facebook.com/yourbrand"
                            value={settingsForm.social_links.facebook}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, facebook: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-slate-500/10 text-slate-900 dark:text-white flex items-center justify-center text-xs font-bold">𝕏</span>
                            <span>X (Twitter)</span>
                          </label>
                          <input
                            type="text"
                            placeholder="@yourbrand"
                            value={settingsForm.social_links.twitter}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, twitter: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-slate-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-red-500/10 text-red-600 flex items-center justify-center text-xs">▶️</span>
                            <span>YouTube</span>
                          </label>
                          <input
                            type="text"
                            placeholder="youtube.com/@yourbrand"
                            value={settingsForm.social_links.youtube}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, youtube: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-red-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <Globe className="w-4 h-4 text-blue-500" />
                            <span>Official Website</span>
                          </label>
                          <input
                            type="text"
                            placeholder="www.yourbrand.com"
                            value={settingsForm.social_links.website}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, website: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center text-xs">💼</span>
                            <span>LinkedIn</span>
                          </label>
                          <input
                            type="text"
                            placeholder="linkedin.com/company/yourbrand"
                            value={settingsForm.social_links.linkedin}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                social_links: { ...settingsForm.social_links, linkedin: e.target.value },
                              })
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: WHATSAPP, ACTION BUTTONS & ADVANCE PAYMENT QR */}
                {settingsActiveTab === 'actions' && (
                  <div className="space-y-6 animate-fade-in">
                    {/* CARD 1: PRIMARY ACTION BUTTON MODE & LABELS */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <MessageCircle className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Product Action Button & Customer Journey
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Configure how shoppers interact with product items on their phones: In-Store floor assistance, direct WhatsApp order, or both.
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                          Conversion & Sales
                        </span>
                      </div>

                      {/* Mode Selection Cards */}
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                          Select Button Mode for Product Details Modal
                        </label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                          {/* Mode 1: SHOW ME */}
                          <div
                            onClick={() => setSettingsForm({ ...settingsForm, action_button_mode: 'show_me' })}
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${settingsForm.action_button_mode === 'show_me'
                                ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 shadow-md ring-2 ring-blue-500/20'
                                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/40'
                              }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-600 flex items-center justify-center font-bold text-xs">
                                  🛎️
                                </span>
                                {settingsForm.action_button_mode === 'show_me' && (
                                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                                    ✓
                                  </span>
                                )}
                              </div>
                              <h4 className="font-extrabold text-xs text-slate-900 dark:text-white">
                                In-Store "SHOW ME" Only
                              </h4>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                                Default floor experience. Alerts on-duty sales staff via WebSocket to fetch the item directly to customer.
                              </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-zinc-800 flex items-center gap-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                              <span>Best for Walk-In Showrooms</span>
                            </div>
                          </div>

                          {/* Mode 2: WhatsApp Direct */}
                          <div
                            onClick={() => setSettingsForm({ ...settingsForm, action_button_mode: 'whatsapp' })}
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${settingsForm.action_button_mode === 'whatsapp'
                                ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-md ring-2 ring-emerald-500/20'
                                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/40'
                              }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center font-bold text-xs">
                                  💬
                                </span>
                                {settingsForm.action_button_mode === 'whatsapp' && (
                                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                                    ✓
                                  </span>
                                )}
                              </div>
                              <h4 className="font-extrabold text-xs text-slate-900 dark:text-white">
                                Direct WhatsApp Button
                              </h4>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                                Converts "SHOW ME" into a WhatsApp button. Customer sends item details or pays advance via UPI QR before messaging.
                              </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-zinc-800 flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              <span>Best for Remote / WhatsApp Orders</span>
                            </div>
                          </div>

                          {/* Mode 3: Both Buttons */}
                          <div
                            onClick={() => setSettingsForm({ ...settingsForm, action_button_mode: 'both' })}
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${settingsForm.action_button_mode === 'both'
                                ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 shadow-md ring-2 ring-purple-500/20'
                                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/40'
                              }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="w-7 h-7 rounded-lg bg-purple-500/15 text-purple-600 flex items-center justify-center font-bold text-xs">
                                  ⚡
                                </span>
                                {settingsForm.action_button_mode === 'both' && (
                                  <span className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px]">
                                    ✓
                                  </span>
                                )}
                              </div>
                              <h4 className="font-extrabold text-xs text-slate-900 dark:text-white">
                                Dual Action (Both Buttons)
                              </h4>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                                Presents both "SHOW ME" and "WhatsApp" buttons side-by-side in the action footer for maximum flexibility.
                              </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-zinc-800 flex items-center gap-1.5 text-[10px] font-bold text-purple-600 dark:text-purple-400">
                              <span>Hybrid In-Store + WhatsApp</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Customizable Button Text & WhatsApp Destination */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>WhatsApp Button Label</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">CTA Text</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. ORDER ON WHATSAPP"
                            value={settingsForm.action_button_label}
                            onChange={(e) => setSettingsForm({ ...settingsForm, action_button_label: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>"SHOW ME" Button Label</span>
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold">Floor CTA</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. SHOW ME"
                            value={settingsForm.action_button_show_me_label}
                            onChange={(e) => setSettingsForm({ ...settingsForm, action_button_show_me_label: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Store WhatsApp Number *</span>
                            <span className="text-[10px] text-emerald-600 font-bold">With Country Code</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. +91 9876543210"
                            value={settingsForm.whatsapp_number}
                            onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: ADVANCE PAYMENT & UPI QR CODE CONFIGURATION */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <CreditCard className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Advance Payment & Store QR Code Settings
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Prompt customers to pay a token amount via UPI/QR code to hold the product before forwarding order confirmation to WhatsApp.
                            </p>
                          </div>
                        </div>

                        {/* Advance Payment Toggle */}
                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, enable_advance_payment: !settingsForm.enable_advance_payment })}
                          className={`px-4 py-2 rounded-2xl font-extrabold text-xs flex items-center gap-2 transition-all cursor-pointer ${settingsForm.enable_advance_payment
                              ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/25 ring-2 ring-purple-400/40'
                              : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200'
                            }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${settingsForm.enable_advance_payment ? 'bg-white animate-pulse' : 'bg-slate-400'}`} />
                          <span>{settingsForm.enable_advance_payment ? 'Advance Payment: Active' : 'Advance Payment: Disabled'}</span>
                        </button>
                      </div>

                      {settingsForm.enable_advance_payment ? (
                        <div className="space-y-6 animate-fade-in">
                          {/* Token Amount Configuration */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-5 rounded-2xl bg-purple-500/5 border border-purple-200/70 dark:border-purple-900/40">
                            <div className="space-y-1.5">
                              <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                                Advance Amount Calculation
                              </label>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => setSettingsForm({ ...settingsForm, advance_amount_type: 'fixed' })}
                                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${settingsForm.advance_amount_type === 'fixed'
                                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                      : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                                    }`}
                                >
                                  Fixed Token (₹)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSettingsForm({ ...settingsForm, advance_amount_type: 'percentage' })}
                                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${settingsForm.advance_amount_type === 'percentage'
                                      ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                      : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                                    }`}
                                >
                                  Percentage (%)
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                                <span>Advance Value {settingsForm.advance_amount_type === 'percentage' ? '(%)' : '(₹)'}</span>
                                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                                  {settingsForm.advance_amount_type === 'percentage' ? 'e.g. 15%' : 'e.g. ₹500'}
                                </span>
                              </label>
                              <input
                                type="number"
                                min="1"
                                placeholder={settingsForm.advance_amount_type === 'percentage' ? '15' : '500'}
                                value={settingsForm.advance_amount_value}
                                onChange={(e) => setSettingsForm({ ...settingsForm, advance_amount_value: e.target.value })}
                                className="w-full bg-white dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* UPI Details & QR Image */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* Left: UPI VPA and Merchant Name */}
                            <div className="lg:col-span-7 space-y-4">
                              <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                                  <span>Store UPI ID / VPA *</span>
                                  <span className="text-[10px] text-slate-500">GPay / PhonePe / Paytm / BHIM</span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="e.g. yourstore@okhdfcbank or merchant@upi"
                                  value={settingsForm.upi_id}
                                  onChange={(e) => setSettingsForm({ ...settingsForm, upi_id: e.target.value })}
                                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                                  UPI Registered Business / Payee Name
                                </label>
                                <input
                                  type="text"
                                  placeholder="e.g. Apex Electronics Showroom Pvt Ltd"
                                  value={settingsForm.upi_name}
                                  onChange={(e) => setSettingsForm({ ...settingsForm, upi_name: e.target.value })}
                                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200">
                                  Payment Instructions Note for Customer
                                </label>
                                <textarea
                                  rows={2}
                                  placeholder="e.g. Scan QR, pay token & share UTR reference number on WhatsApp to hold the product immediately."
                                  value={settingsForm.advance_payment_note}
                                  onChange={(e) => setSettingsForm({ ...settingsForm, advance_payment_note: e.target.value })}
                                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                                />
                              </div>

                              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 text-[11px] text-blue-800 dark:text-blue-300">
                                💡 <strong>Pro-Tip for Instant 1-Click Payments:</strong> Upload your counter standee QR (PhonePe Business, Paytm Merchant, or BharatPe QR) or enter a registered business UPI ID. This allows customers to pay with 100% success without Paytm personal account warnings!
                              </div>
                            </div>

                            {/* Right: Payment QR Code Image Upload */}
                            <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 flex flex-col items-center text-center space-y-3">
                              <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider">
                                Store UPI QR Code Image
                              </span>

                              {settingsForm.payment_qr_image ? (
                                <div className="relative group">
                                  <div className="w-36 h-36 rounded-2xl bg-white p-2 border-2 border-emerald-500/50 shadow-md flex items-center justify-center overflow-hidden">
                                    <img
                                      src={settingsForm.payment_qr_image}
                                      alt="Store Payment QR"
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setSettingsForm({ ...settingsForm, payment_qr_image: '' })}
                                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shadow-md hover:bg-red-700 cursor-pointer"
                                    title="Remove QR code"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <div className="w-36 h-36 rounded-2xl bg-white dark:bg-zinc-800 border-2 border-dashed border-slate-300 dark:border-zinc-700 flex flex-col items-center justify-center text-slate-400 gap-1 p-3">
                                  <QrCode className="w-8 h-8 text-purple-500/60" />
                                  <span className="text-[10px] font-bold text-center">No Custom QR</span>
                                  <span className="text-[9px] text-slate-400 text-center leading-tight">
                                    {settingsForm.upi_id ? 'Dynamic UPI QR will be auto-generated' : 'Upload your PhonePe/GPay QR'}
                                  </span>
                                </div>
                              )}

                              <label className="w-full">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handlePaymentQrUpload}
                                  className="hidden"
                                  disabled={isUploadingPaymentQr}
                                />
                                <span className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-purple-600/20 transition-all">
                                  {isUploadingPaymentQr ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Uploading QR...</span>
                                    </>
                                  ) : (
                                    <>
                                      <UploadCloud className="w-3.5 h-3.5" />
                                      <span>{settingsForm.payment_qr_image ? 'Change QR Image' : 'Upload Payment QR'}</span>
                                    </>
                                  )}
                                </span>
                              </label>
                              <p className="text-[10px] text-slate-500 dark:text-zinc-400 leading-tight">
                                Upload your counter standee QR code or leave empty to auto-generate from UPI ID.
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-zinc-900/40 border border-slate-200 dark:border-zinc-800 text-center space-y-1">
                          <p className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                            Advance payment is currently turned off.
                          </p>
                          <p className="text-[11px] text-slate-400">
                            When clicked, the WhatsApp button will open WhatsApp directly with prefilled item specifications without requesting advance payment.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* CARD 3: LIVE PREVIEW ACCORDION */}
                    <div className="p-6 rounded-3xl bg-slate-900 text-white shadow-xl space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                          <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-300">
                            Live Customer Action Bar Preview
                          </h4>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 font-mono text-slate-300">
                          Mode: {settingsForm.action_button_mode.toUpperCase()}
                        </span>
                      </div>

                      <div className="p-4 rounded-2xl bg-black/60 border border-white/10 flex items-center gap-2.5">
                        <div className="px-3.5 py-3 rounded-xl bg-white/10 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 opacity-70">
                          <Bookmark className="w-4 h-4 text-blue-400" />
                          <span>Reserve</span>
                        </div>

                        {(settingsForm.action_button_mode === 'show_me' || settingsForm.action_button_mode === 'both') && (
                          <div className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-blue-500/20 truncate">
                            <HandHeart className="w-4 h-4 shrink-0" />
                            <span className="truncate">{settingsForm.action_button_show_me_label || 'SHOW ME'}</span>
                          </div>
                        )}

                        {(settingsForm.action_button_mode === 'whatsapp' || settingsForm.action_button_mode === 'both') && (
                          <div className="flex-1 py-3 px-4 rounded-xl bg-[#25D366] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 truncate">
                            <MessageCircle className="w-4 h-4 shrink-0 fill-white" />
                            <span className="truncate">{settingsForm.action_button_label || 'ORDER ON WHATSAPP'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: BILLING, INVOICE MEMOS & FRESH RESET */}
                {settingsActiveTab === 'billing' && (
                  <div className="space-y-6 animate-fade-in">
                    {/* CARD 1: BILL PRINT MEMO & RECEIPT CUSTOMIZATION */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <Receipt className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              Printed Bill Memo & Invoice Preferences
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400">
                              Custom business tagline, shop contact, and return/exchange policy printed on physical thermal estimates & WhatsApp bills.
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800 self-start sm:self-auto">
                          Invoice Header & Footer
                        </span>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Bill Header Tagline / Deal Description</span>
                            <span className="text-[10px] text-slate-400">e.g. Deals In : All Types Of Clothing & Apparels</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Deals In : Premium Menswear & Accessories"
                            value={settingsForm.bill_tagline}
                            onChange={(e) => setSettingsForm({ ...settingsForm, bill_tagline: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Printed right underneath your shop's name on physical receipts and WhatsApp invoice copies.
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-slate-800 dark:text-zinc-200 flex items-center justify-between">
                            <span>Bill Terms & Exchange / Return Policy Note</span>
                            <span className="text-[10px] text-slate-400">Printed at the bottom of the bill</span>
                          </label>
                          <textarea
                            rows={2}
                            placeholder="e.g. No Return, Only Exchange Within 3 Days Onwards 2 pm"
                            value={settingsForm.bill_terms}
                            onChange={(e) => setSettingsForm({ ...settingsForm, bill_terms: e.target.value })}
                            className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: RESET ALL BILLING DATA (DANGER ZONE / FRESH START) */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-rose-50/50 dark:bg-rose-950/20 border-2 border-rose-200 dark:border-rose-900/50 shadow-xl shadow-rose-500/5 space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-rose-100 dark:border-rose-900/40">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/30">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-extrabold text-base text-rose-950 dark:text-rose-200">
                                Reset Billing & Fresh Start POS
                              </h3>
                              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white">
                                DANGER ZONE
                              </span>
                            </div>
                            <p className="text-xs text-rose-700/80 dark:text-rose-300/80 mt-0.5">
                              Completely wipe all counter bills and transactions to restart fresh from Bill #1.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-200/80 dark:border-rose-900/40 text-xs text-slate-700 dark:text-zinc-300 space-y-2">
                        <p className="font-bold text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>What happens when you reset billing data:</span>
                        </p>
                        <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-zinc-400 pl-1 text-[11px] leading-relaxed">
                          <li>All past POS bills, sales invoices, and line-item records for <strong>{settingsForm.name || currentShop.name}</strong> will be permanently deleted.</li>
                          <li>All Soundbox transaction logs and UPI reconciliation entries will be cleared.</li>
                          <li>The bill serial number will automatically reset to <strong>0</strong>, so your very next bill will start fresh from <strong>Bill #1</strong> (<code className="bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded font-mono text-blue-600 dark:text-blue-400">BILL-S{currentShop.id}-0001</code>).</li>
                          <li><strong className="text-emerald-700 dark:text-emerald-400">Safe:</strong> Your product catalog, inventory stock levels, employee logins, and online customer reservations are completely preserved and untouched.</li>
                        </ul>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                        <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                          Ready to clear demo bills or restart your store's billing counter?
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setResetBillingConfirmText('');
                            setShowResetBillingModal(true);
                          }}
                          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 hover:from-rose-500 hover:to-red-500 text-white font-extrabold text-xs sm:text-sm shadow-xl shadow-rose-600/30 border border-rose-400/40 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-4 h-4" />
                          <span>Reset All Billing Data</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* FLOATING MASTER SAVE DOCK */}
                <div className="sticky bottom-4 z-20 p-4 rounded-3xl bg-slate-900/90 dark:bg-black/90 backdrop-blur-xl border border-white/10 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-white">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <h5 className="font-extrabold text-xs text-white">
                        Changes Ready to Publish
                      </h5>
                      <p className="text-[11px] text-slate-400">
                        Instantly synced across customer portal, mobile staff apps, and print QR codes.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button
                      type="submit"
                      disabled={isSavingSettings}
                      className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl text-xs sm:text-sm font-black shadow-xl shadow-blue-600/30 border border-blue-400/30 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingSettings ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>{isSavingSettings ? 'Publishing Studio Changes...' : 'Save & Publish All Settings'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* ======================================================== */}
      {/* RESET ALL BILLING DATA CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {showResetBillingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-rose-200 dark:border-rose-900/50 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-200 dark:border-rose-900/30">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Reset All Billing Records?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                This will permanently delete all POS sales bills, line items, and transaction logs for <strong className="text-slate-800 dark:text-zinc-200">"{settingsForm.name || currentShop.name}"</strong>.
              </p>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-left text-xs space-y-1.5 text-rose-900 dark:text-rose-300">
                <p className="font-bold flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Fresh Start Guarantee</span>
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                  Your billing counter will be reset back to 0. The next bill you issue will be <strong>Bill #1</strong>. Catalog products and inventory are completely safe.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={isResettingBilling}
                onClick={() => {
                  setShowResetBillingModal(false);
                  setResetBillingConfirmText('');
                }}
                className="w-1/2 py-3 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-2xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResettingBilling}
                onClick={handleResetBilling}
                className="w-1/2 py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isResettingBilling ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Resetting...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Yes, Reset All</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT CREATE & EDIT MODAL */}
      {/* ======================================================== */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 w-full max-w-lg rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="truncate">{editingProduct ? 'Edit Catalog Product' : 'Create New In-Store Product'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  stopLiveCamera();
                  setShowProductModal(false);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5">
              {/* Product Name */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Brand & Category */}
              <div className={`grid grid-cols-1 ${settingsForm.show_brand_field !== false ? 'sm:grid-cols-2' : ''} gap-3`}>
                {settingsForm.show_brand_field !== false && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      Brand
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Sony, Apple, Samsung"
                      value={prodForm.brand}
                      onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                      className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      Category *
                    </label>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setShowCategoryManagerModal(true)}
                        className="text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                        title="Manage or remove categories"
                      >
                        <Settings className="w-3 h-3 text-slate-400" />
                        <span>Manage / Remove</span>
                      </button>
                      <span className="text-slate-300 dark:text-zinc-700">|</span>
                      <button
                        type="button"
                        onClick={() => setShowNewCategoryInput(!showNewCategoryInput)}
                        className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{showNewCategoryInput ? 'Cancel' : 'Create New'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline Category Creator Box */}
                  {showNewCategoryInput ? (
                    <div className="p-3 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 space-y-2 animate-fade-in mt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                          <Tag className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          <span>Add New In-Store Category</span>
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-zinc-400">Saved for future products</span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Category name (e.g. Wireless Audio, Accessories)"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickCreateCategory(e);
                            }
                          }}
                          className="flex-1 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-700 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleQuickCreateCategory}
                          disabled={isCreatingCategory || !newCategoryName.trim()}
                          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm transition-all cursor-pointer"
                        >
                          {isCreatingCategory ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                        <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold shrink-0">Icon:</span>
                        {['Tag', 'Laptop', 'Smartphone', 'Tv', 'Headphones', 'Watch', 'Sparkles', 'Package'].map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => setNewCategoryIcon(ic)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors shrink-0 ${newCategoryIcon === ic
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700 hover:border-slate-300'
                              }`}
                          >
                            {ic}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <select
                      value={prodForm.category_id}
                      onChange={(e) => {
                        if (e.target.value === '__new__') {
                          setShowNewCategoryInput(true);
                        } else if (e.target.value === '__manage__') {
                          setShowCategoryManagerModal(true);
                        } else {
                          setProdForm({ ...prodForm, category_id: e.target.value });
                        }
                      }}
                      className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="">Select Category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                      <option value="__new__" className="text-blue-600 font-bold">
                        + Create New Category...
                      </option>
                      <option value="__manage__" className="text-slate-500 font-bold">
                        ⚙ Manage & Remove Categories...
                      </option>
                    </select>
                  )}
                </div>
              </div>

              {/* Price & SKU */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Retail Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="399.99"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    SKU Identifier
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. SNY-WH1000-BLK"
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Physical Location & Initial Stock / Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Store Shelf Location
                  </label>
                  <select
                    value={prodForm.primary_location_id}
                    onChange={(e) => setProdForm({ ...prodForm, primary_location_id: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">Unassigned Floor Display</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.label} (Pos {loc.position})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  {editingProduct ? (
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                        Status
                      </label>
                      <select
                        value={prodForm.status}
                        onChange={(e) => setProdForm({ ...prodForm, status: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      >
                        <option value="active">Active (On Showroom Floor)</option>
                        <option value="draft">Draft (Hidden)</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                        Initial Stock Quantity
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={prodForm.initial_stock}
                        onChange={(e) => setProdForm({ ...prodForm, initial_stock: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Product Images: Direct Camera Click, Gallery Files OR Web Links */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-blue-500" />
                      <span>Product Images</span>
                    </label>
                    {prodForm.images?.length > 0 && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                        {prodForm.images.length} {prodForm.images.length === 1 ? 'image' : 'images'}
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-xl text-[11px] font-bold self-start sm:self-auto border border-slate-200/60 dark:border-zinc-700/60">
                    <button
                      type="button"
                      onClick={() => setImageUploadMode('upload')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${imageUploadMode === 'upload'
                          ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Upload & Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUploadMode('url')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${imageUploadMode === 'url'
                          ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Add by URL</span>
                    </button>
                  </div>
                </div>

                {/* Upload & Camera Mode */}
                {imageUploadMode === 'upload' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {/* Option 1: Direct Click Pic (1:1 Camera) */}
                      <div className="relative rounded-2xl border-2 border-dashed border-blue-400/80 dark:border-blue-500/50 bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-100/50 dark:hover:bg-blue-900/30 transition-all p-3 sm:p-4 flex flex-col justify-between group">
                        <button
                          type="button"
                          onClick={() => startLiveCamera('environment')}
                          className="flex items-center sm:flex-col justify-start sm:justify-center gap-3 cursor-pointer text-left sm:text-center w-full active:scale-[0.98] transition-transform"
                        >
                          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/30 group-hover:scale-105 transition-transform">
                            {isUploadingImage || isCapturingLive ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5 sm:justify-center">
                              <span>Click Pic</span>
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-blue-200 dark:bg-blue-800 text-blue-700 dark:text-blue-200">
                                1:1 Square
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
                              Snap 1:1 photo without crop prompt
                            </div>
                          </div>
                        </button>

                        <label className="mt-2.5 pt-2 border-t border-blue-200/60 dark:border-blue-900/60 w-full text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center justify-center gap-1 cursor-pointer transition-colors">
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => handleFileUpload(e, true)}
                            disabled={isUploadingImage}
                            className="hidden"
                          />
                          <Sparkles className="w-3 h-3" />
                          <span>Native Device Camera</span>
                        </label>
                      </div>

                      {/* Option 2: Select Pics (Gallery / Files) */}
                      <div className="relative rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-900/60 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-all p-3 sm:p-4 flex flex-col justify-between group">
                        <label className="flex items-center sm:flex-col justify-start sm:justify-center gap-3 cursor-pointer text-left sm:text-center w-full active:scale-[0.98] transition-transform">
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleFileUpload}
                            disabled={isUploadingImage}
                            className="hidden"
                          />
                          <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            {isUploadingImage ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5 sm:justify-center">
                              <span>Select Pics</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300">
                                Gallery
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
                              Browse device files
                            </div>
                          </div>
                        </label>

                        <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-zinc-800 w-full text-[10px] text-slate-400 dark:text-zinc-500 text-center">
                          Select multiple photos (PNG, JPG, WEBP)
                        </div>
                      </div>
                    </div>

                    {/* Helper status row */}
                    <div className="flex items-center justify-between px-1 text-[10px] text-slate-400 dark:text-zinc-500">
                      <span>Max 10MB per image</span>
                      {isUploadingImage && (
                        <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 animate-pulse">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Uploading photo...
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  /* URL Mode */
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="https://images.unsplash.com/... or paste image web link"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddImageUrl();
                        }
                      }}
                      className="flex-1 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      className="px-3.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-all shrink-0 shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                )}

                {/* Multiple Images Gallery Grid & Cover Photo Selector */}
                {prodForm.images && prodForm.images.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">Product Gallery ({prodForm.images.length})</span>
                        <button
                          type="button"
                          onClick={toggleAutoRemoveBg}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${settingsForm.auto_remove_bg
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
                            }`}
                          title="Toggle auto background removal for camera & uploads"
                        >
                          <Sparkles className="w-2.5 h-2.5 text-purple-500" />
                          <span>Auto BG: {settingsForm.auto_remove_bg ? 'ON' : 'OFF'}</span>
                        </button>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500">First image is Cover • Tap BG on any photo to remove background</span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 p-2.5 bg-slate-50 dark:bg-zinc-900/80 rounded-2xl border border-slate-200 dark:border-zinc-800">
                      {prodForm.images.map((imgUrl, idx) => {
                        const isCover = idx === 0;
                        return (
                          <div
                            key={idx}
                            className={`relative group aspect-square rounded-xl overflow-hidden border-2 transition-all ${isCover
                                ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-sm'
                                : 'border-slate-200 dark:border-zinc-700 hover:border-slate-400'
                              }`}
                          >
                            <img
                              src={imgUrl}
                              alt={`Product image ${idx + 1}`}
                              className="w-full h-full object-cover bg-white dark:bg-zinc-800"
                              onError={(e) => {
                                e.target.src = 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=200&q=80';
                              }}
                            />

                            {/* Cover Badge or Set As Cover Button */}
                            {isCover ? (
                              <div className="absolute top-1 left-1 bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shadow-sm">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>Cover</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryImage(idx)}
                                className="absolute top-1 left-1 bg-black/75 hover:bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer shadow-sm"
                                title="Set as showroom Cover Photo"
                              >
                                Set Cover
                              </button>
                            )}

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              className="absolute top-1 right-1 w-6 h-6 rounded-md bg-black/75 hover:bg-rose-600 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer shadow-sm"
                              title="Remove image"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Crop & Rotate Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setCropperModal({
                                  isOpen: true,
                                  imageSrc: imgUrl,
                                  targetIndex: idx,
                                  originalFile: null,
                                  type: 'product',
                                  title: 'Crop & Rotate Product Image',
                                  aspectRatio: '1:1',
                                  circularCrop: false,
                                });
                              }}
                              className="absolute bottom-1 left-1 bg-black/75 hover:bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer shadow-sm"
                              title="Crop & Rotate photo"
                            >
                              <Crop className="w-2.5 h-2.5" />
                              <span>Edit</span>
                            </button>

                            {/* 1-Click Manual Remove BG Button */}
                            {/* <button
                              type="button"
                              disabled={removingBgIndex === idx}
                              onClick={() => handleManualRemoveBg(idx)}
                              className="absolute bottom-1 right-1 bg-purple-600/90 hover:bg-purple-700 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer shadow-sm disabled:opacity-60"
                              title="Remove background with AI (1-click)"
                            >
                              {removingBgIndex === idx ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-2.5 h-2.5" />
                              )}
                              <span>{removingBgIndex === idx ? '...' : 'BG'}</span>
                            </button> */}

                            {/* Loading overlay during background removal */}
                            {removingBgIndex === idx && (
                              <div className="absolute inset-0 bg-purple-950/70 backdrop-blur-[1px] flex flex-col items-center justify-center text-white z-20">
                                <Loader2 className="w-5 h-5 animate-spin text-purple-300" />
                                <span className="text-[9px] font-bold mt-1 text-purple-200">Cutting BG...</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Description & Auto-Generate Engine */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      Description
                    </label>
                    {autoDescFeedback && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1 animate-fade-in">
                        <Check className="w-2.5 h-2.5" />
                        <span>{autoDescFeedback}</span>
                      </span>
                    )}
                  </div>

                  {/* Auto-Generate Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleGenerateAutoDescription('engaging')}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs transition-all active:scale-95 cursor-pointer"
                      title="Auto-write showroom product description using Name, Brand, Category, Price & Location"
                    >
                      <Sparkles className="w-3 h-3 animate-pulse" />
                      <span>Auto Write</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateAutoDescription('bullets')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer border ${autoDescStyle === 'bullets'
                          ? 'bg-slate-200 dark:bg-zinc-700 text-slate-900 dark:text-white border-slate-300 dark:border-zinc-600'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-400 border-transparent'
                        }`}
                      title="Generate as structured bullet points"
                    >
                      Bullets
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateAutoDescription('concise')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer border ${autoDescStyle === 'concise'
                          ? 'bg-slate-200 dark:bg-zinc-700 text-slate-900 dark:text-white border-slate-300 dark:border-zinc-600'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-400 border-transparent'
                        }`}
                      title="Generate 1-line crisp overview"
                    >
                      Crisp
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  placeholder="Key features, specifications, and showroom details... (or tap 'Auto Write' above to generate automatically)"
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all leading-relaxed"
                />

                <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-zinc-500 px-0.5">
                  <span>Smart auto-copy tailored by Name, Brand, Category, Price & Shelf Location.</span>
                  {previousDescription && previousDescription !== prodForm.description && (
                    <button
                      type="button"
                      onClick={() => {
                        const temp = prodForm.description;
                        setProdForm({ ...prodForm, description: previousDescription });
                        setPreviousDescription(temp);
                      }}
                      className="text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                    >
                      Undo Auto-Text
                    </button>
                  )}
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => {
                    stopLiveCamera();
                    setShowProductModal(false);
                  }}
                  className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-1.5"
                >
                  {actionLoading ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* LIVE CAMERA CAPTURE MODAL */}
      {/* ======================================================== */}
      {showLiveCameraModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-fade-in select-none">
          <div className="bg-slate-900 border border-zinc-700 w-full max-w-md rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col items-center gap-3">
            {/* Header */}
            <div className="flex items-center justify-between w-full pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Camera className="w-4 h-4 text-blue-400" />
                <span>1:1 Product Camera</span>
              </div>
              <div className="flex items-center gap-2">
                {capturedCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-fade-in">
                    {capturedCount} photo{capturedCount > 1 ? 's' : ''} added
                  </span>
                )}
                {/* Auto BG live toggle badge inside camera */}
                <button
                  type="button"
                  onClick={toggleAutoRemoveBg}
                  className={`text-[10px] font-bold px-2 py-1 rounded-full border transition-all cursor-pointer flex items-center gap-1 ${settingsForm.auto_remove_bg
                      ? 'bg-purple-600 border-purple-400 text-white shadow-sm'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-white'
                    }`}
                  title="Toggle Auto Background Removal on camera snaps"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Auto BG: {settingsForm.auto_remove_bg ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopLiveCamera}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                  title="Close camera"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 1:1 Square Live Video Viewport (Matches Customer View Product Cards) */}
            <div className="relative w-full aspect-square max-w-[340px] sm:max-w-[370px] bg-black rounded-3xl overflow-hidden border-2 border-zinc-700 flex items-center justify-center shadow-2xl mx-auto">
              <video
                ref={(el) => {
                  liveVideoRef.current = el;
                  if (el && cameraStreamRef.current && el.srcObject !== cameraStreamRef.current) {
                    el.srcObject = cameraStreamRef.current;
                    el.play().catch(() => { });
                  }
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* Shutter White Flash effect */}
              {cameraFlash && (
                <div className="absolute inset-0 bg-white/90 z-30 transition-opacity duration-150 pointer-events-none" />
              )}

              {/* Rule-of-Thirds Grid Lines */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-25">
                <div className="border-r border-b border-white"></div>
                <div className="border-r border-b border-white"></div>
                <div className="border-b border-white"></div>
                <div className="border-r border-b border-white"></div>
                <div className="border-r border-b border-white"></div>
                <div className="border-b border-white"></div>
                <div className="border-r border-b border-white"></div>
                <div className="border-r border-b border-white"></div>
                <div></div>
              </div>

              {/* Viewfinder Outer Guide Frame */}
              <div className="absolute inset-3.5 border border-dashed border-white/35 rounded-2xl pointer-events-none" />

              {/* Badges */}
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-black/65 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/10">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>1:1 Customer Card Fit</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between w-full px-2 pt-1">
              {/* Switch Front/Rear Camera */}
              <button
                type="button"
                onClick={switchLiveCamera}
                className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer flex flex-col items-center gap-1 text-[10px] font-bold active:scale-95"
                title="Switch front/rear camera"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Flip</span>
              </button>

              {/* Shutter Capture Button */}
              <button
                type="button"
                onClick={captureFromLiveCamera}
                disabled={isCapturingLive}
                className="relative w-16 h-16 rounded-full border-4 border-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-xl cursor-pointer disabled:opacity-60"
                title="Click Picture (Direct 1:1 Snap)"
              >
                <div className="w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/40">
                  {isCapturingLive ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Camera className="w-6 h-6" />
                  )}
                </div>
              </button>

              {/* Done / Finished Button */}
              <button
                type="button"
                onClick={stopLiveCamera}
                className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white transition-all cursor-pointer flex flex-col items-center gap-1 text-[10px] font-bold shadow-md shadow-emerald-600/30 active:scale-95"
                title="Done taking photos"
              >
                <Check className="w-4 h-4" />
                <span>Done</span>
              </button>
            </div>

            <p className="text-[10px] text-zinc-400 text-center">
              Frames in exact 1:1 square ratio. Snaps directly without crop popup — take multiple photos, then tap Done.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CATEGORY MANAGEMENT & REMOVAL MODAL */}
      {/* ======================================================== */}
      {showCategoryManagerModal && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 w-full max-w-lg rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>Store Categories Management</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                  Create new categories or remove unnecessary categories for your shop
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCategoryManagerModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Add Category Card */}
            <form onSubmit={handleCreateCategoryFromManager} className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create New In-Store Category</span>
                </span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">Available instantly</span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Smart Wearables, Footwear, Books..."
                  value={catMgrForm.name}
                  onChange={(e) => setCatMgrForm({ ...catMgrForm, name: e.target.value })}
                  className="flex-1 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-700/80 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSavingCategory || !catMgrForm.name.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm transition-all cursor-pointer"
                >
                  {isSavingCategory ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Create</span>
                    </>
                  )}
                </button>
              </div>

              {/* Icon picker chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold shrink-0">Icon:</span>
                {['Tag', 'Smartphone', 'Laptop', 'Tv', 'Headphones', 'Watch', 'Sparkles', 'Package', 'Shirt', 'ShoppingBag'].map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setCatMgrForm({ ...catMgrForm, icon: ic })}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors shrink-0 cursor-pointer ${catMgrForm.icon === ic
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700 hover:border-slate-300'
                      }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </form>

            {/* Categories List & Rearrangement option */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                <span>Your Store's Categories ({categories.length})</span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-normal">
                  Top item shows first in showroom
                </span>
              </div>

              {/* Rearrange Tip Banner */}
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 min-w-0">
                  <ArrowUpDown className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="truncate">
                    <strong>Rearrange:</strong> Hold & drag any category up or down to reorder. Top item appears first to customers.
                  </span>
                </div>
                {isReorderingCategories && (
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 shrink-0 animate-pulse">
                    <Loader2 className="w-3 h-3 animate-spin" /> Saving...
                  </span>
                )}
              </div>

              {categories.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800">
                  No categories defined yet. Use the form above to create your first category.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {categories.map((cat, idx) => {
                    const isDragging = draggedCategoryIndex === idx;
                    const isOver = dragOverCategoryIndex === idx;
                    return (
                      <div
                        key={cat.id}
                        data-category-index={idx}
                        draggable
                        onDragStart={(e) => handleCategoryDragStart(e, idx)}
                        onDragEnter={(e) => handleCategoryDragEnter(e, idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDragEnd={handleCategoryDragEnd}
                        onTouchStart={(e) => handleCategoryTouchStart(e, idx)}
                        onTouchMove={handleCategoryTouchMove}
                        onTouchEnd={handleCategoryTouchEnd}
                        className={`flex items-center justify-between p-3 rounded-2xl border transition-all select-none cursor-grab active:cursor-grabbing ${isDragging
                            ? 'opacity-40 scale-[0.98] border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 shadow-inner'
                            : isOver
                              ? 'border-blue-500 ring-2 ring-blue-500/30 bg-blue-50/70 dark:bg-blue-950/50 scale-[1.01]'
                              : 'bg-slate-50 dark:bg-zinc-900/80 border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Grip Handle icon indicating hold & drag */}
                          <div
                            className="p-1 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 flex items-center justify-center shrink-0 touch-none"
                            title="Hold and drag to reorder"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>

                          {/* Position Badge: #1, #2, etc. */}
                          <span
                            className={`w-6 h-6 rounded-lg text-[10px] font-extrabold flex items-center justify-center shrink-0 ${idx === 0
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                              }`}
                            title={idx === 0 ? 'Top priority in showroom' : `Position #${idx + 1}`}
                          >
                            #{idx + 1}
                          </span>

                          <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/40">
                            <Tag className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {cat.name}
                              </h4>
                              {idx === 0 && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-extrabold shrink-0">
                                  1st in Showroom
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-zinc-500 flex items-center gap-1.5">
                              <span>slug: {cat.slug}</span>
                              {cat.products_count !== undefined && (
                                <>
                                  <span>•</span>
                                  <span className="font-semibold text-slate-600 dark:text-zinc-300">
                                    {cat.products_count} {cat.products_count === 1 ? 'product' : 'products'}
                                  </span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Clean Action button: Delete */}
                        <div className="flex items-center shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingCategory(cat);
                            }}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                            title={`Delete category "${cat.name}"`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setShowCategoryManagerModal(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DELETE CATEGORY CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deletingCategory && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-rose-200 dark:border-rose-900/50 w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Remove Category?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Are you sure you want to remove <strong className="text-slate-800 dark:text-zinc-200">"{deletingCategory.name}"</strong> from your shop?
              </p>
              <p className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-xl mt-2">
                Any products currently in this category will become unassigned, but will not be deleted.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingCategory(null)}
                className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={confirmDeleteCategory}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition-all flex items-center justify-center gap-1.5"
              >
                {actionLoading ? 'Removing...' : 'Remove Category'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DELETE PRODUCT CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-rose-200 dark:border-rose-900/50 w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Delete Product?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Are you sure you want to remove <strong className="text-slate-800 dark:text-zinc-200">"{deletingProduct.name}"</strong>? This will remove its inventory records and pricing.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingProduct(null)}
                className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={confirmDeleteProduct}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition-all"
              >
                {actionLoading ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ADJUST INVENTORY STOCK MODAL */}
      {/* ======================================================== */}
      {showAdjustStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-500" />
                Adjust Physical Stock
              </h3>
              <button
                type="button"
                onClick={() => setShowAdjustStockModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs">
              <div>
                Item: <strong className="text-slate-800 dark:text-zinc-200">{selectedInventoryItem?.product?.name}</strong>
              </div>
              <div className="text-slate-500 dark:text-zinc-400 text-[11px] mt-0.5">
                Current Available Stock: <strong className="text-blue-600 dark:text-blue-400">{selectedInventoryItem?.available_quantity} units</strong>
              </div>
            </div>

            <form onSubmit={handleAdjustStock} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Movement Type</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="stock_in">Stock In (Shipment arrived / Restock)</option>
                  <option value="stock_out">Stock Out (Sold or transferred to warehouse)</option>
                  <option value="adjustment">Manual Recount / Correction</option>
                  <option value="damage">Damaged / Defective Write-off</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Reason / Reference PO</label>
                <input
                  type="text"
                  placeholder="e.g. Weekly replenishment shipment #PO-941"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setShowAdjustStockModal(false)}
                  className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
                >
                  {actionLoading ? 'Saving...' : 'Save Stock Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* LOCATION CREATE & EDIT MODAL */}
      {/* ======================================================== */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-500" />
                {editingLocation ? 'Edit Store Location' : 'Register Store Micro-Location'}
              </h3>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLocation} className="space-y-3.5">
              {!editingLocation && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Floor Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Ground Floor"
                        value={locForm.floor_name}
                        onChange={(e) => setLocForm({ ...locForm, floor_name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Section Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Smartphones & Audio"
                        value={locForm.section_name}
                        onChange={(e) => setLocForm({ ...locForm, section_name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Aisle</label>
                      <input
                        type="text"
                        required
                        placeholder="Aisle A1"
                        value={locForm.aisle_name}
                        onChange={(e) => setLocForm({ ...locForm, aisle_name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Rack</label>
                      <input
                        type="text"
                        required
                        placeholder="Rack 01"
                        value={locForm.rack_name}
                        onChange={(e) => setLocForm({ ...locForm, rack_name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Shelf</label>
                      <input
                        type="text"
                        required
                        placeholder="Shelf 01"
                        value={locForm.shelf_name}
                        onChange={(e) => setLocForm({ ...locForm, shelf_name: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Position / Bin Identifier</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bay 1, Eye-Level, Top Rack"
                  value={locForm.position}
                  onChange={(e) => setLocForm({ ...locForm, position: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {editingLocation && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Display Label Override</label>
                  <input
                    type="text"
                    placeholder="e.g. Ground-Laptops-R1-S2-Pos1"
                    value={locForm.label || ''}
                    onChange={(e) => setLocForm({ ...locForm, label: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setShowLocationModal(false)}
                  className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
                >
                  {actionLoading ? 'Saving...' : editingLocation ? 'Update Location' : 'Create Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DELETE LOCATION CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deletingLocation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-rose-200 dark:border-rose-900/50 w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Remove Store Location?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Are you sure you want to remove <strong className="text-slate-800 dark:text-zinc-200">"{deletingLocation.label}"</strong>? Make sure no products are currently assigned to this shelf.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingLocation(null)}
                className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={confirmDeleteLocation}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition-all"
              >
                {actionLoading ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* EMPLOYEE CREATE & EDIT MODAL */}
      {/* ======================================================== */}
      {showEmployeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-700 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-500" />
                {editingEmployee ? 'Edit Staff Member' : 'Add New Staff Member'}
              </h3>
              <button
                type="button"
                onClick={() => setShowEmployeeModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Morgan"
                  value={empForm.name}
                  onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {!editingEmployee && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="alex@ShopsFlow.io"
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Phone</label>
                  <input
                    type="text"
                    placeholder="+1 555-0192"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Role</label>
                  <select
                    value={empForm.role}
                    onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="staff">Floor Staff</option>
                    <option value="manager">Shift Manager</option>
                    <option value="inventory_manager">Inventory Specialist</option>
                    <option value="cashier">Cashier</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Assigned Zone</label>
                  <input
                    type="text"
                    placeholder="e.g. Aisle A1-A3, Laptops"
                    value={empForm.assigned_zone}
                    onChange={(e) => setEmpForm({ ...empForm, assigned_zone: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Status</label>
                  <select
                    value={empForm.status}
                    onChange={(e) => setEmpForm({ ...empForm, status: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="online">Online (Available for Dispatch)</option>
                    <option value="busy">Busy with Shopper</option>
                    <option value="on_break">On Break</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              {!editingEmployee && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">Password</label>
                  <input
                    type="password"
                    placeholder="Default: password123"
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs mt-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setShowEmployeeModal(false)}
                  className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
                >
                  {actionLoading ? 'Saving...' : editingEmployee ? 'Update Staff' : 'Add to Roster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DELETE EMPLOYEE CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deletingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#18181B] border border-rose-200 dark:border-rose-900/50 w-full max-w-sm rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Remove Staff Member?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Are you sure you want to remove <strong className="text-slate-800 dark:text-zinc-200">"{deletingEmployee.name}"</strong> ({deletingEmployee.employee_code}) from the roster?
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeletingEmployee(null)}
                className="w-1/2 py-2.5 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={confirmDeleteEmployee}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition-all"
              >
                {actionLoading ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* QR CODE SIGNAGE MODAL */}
      {/* ======================================================== */}
      {showQRModal && (
        <QRCodeModal
          title={currentShop.name}
          subtitle="Scan to browse our in-store catalog & request staff assistance"
          value={`${window.location.origin}/shop/${currentShop.slug}`}
          onClose={() => setShowQRModal(false)}
        />
      )}

      {/* ======================================================== */}
      {/* CUSTOMER DUE BILLS & CREDIT LEDGER MODAL */}
      {/* ======================================================== */}
      <DueBillsModal
        isOpen={showDueBillsModal}
        onClose={() => setShowDueBillsModal(false)}
        role="admin"
        onBillUpdated={() => {
          const dueParams = { period: overviewPeriod };
          if (overviewPeriod === 'custom' && selectedCustomDate) {
            dueParams.date = selectedCustomDate;
          }
          adminService.getDashboard(dueParams).then((res) => {
            if (res?.data) setDashboardData(res.data);
          });
        }}
      />

      {/* ======================================================== */}
      {/* IMAGE CROP & ROTATE MODAL */}
      {/* ======================================================== */}
      <ImageCropperModal
        isOpen={cropperModal.isOpen}
        imageSrc={cropperModal.imageSrc}
        title={cropperModal.title || (cropperModal.type === 'logo' ? 'Crop & Rotate Store Logo' : 'Crop & Rotate Product Image')}
        initialAspectRatio={cropperModal.aspectRatio || '1:1'}
        circularCrop={cropperModal.circularCrop || false}
        onClose={() => setCropperModal({ isOpen: false, imageSrc: '', targetIndex: null, originalFile: null, type: 'product' })}
        onSave={handleSaveCroppedImage}
        onSkip={cropperModal.targetIndex === null && cropperModal.originalFile ? handleSkipCrop : null}
      />
    </div>
  );
}
