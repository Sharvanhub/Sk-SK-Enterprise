import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  INITIAL_PRODUCTS,
  INITIAL_PINCODES,
  INITIAL_USERS,
  INITIAL_ORDERS,
  INITIAL_BATCHES,
  INITIAL_SECURITY_AUDITS
} from './src/data/initialData.js';
import { Product, ServiceablePincode, UserProfile, Order, ProductionBatch, AISecurityAudit, AppNotification } from './src/types.js';

// In-memory data storage (simulating database for state persistence during runtime)
let products: Product[] = [...INITIAL_PRODUCTS];
let pincodes: ServiceablePincode[] = [...INITIAL_PINCODES];
let users: UserProfile[] = [...INITIAL_USERS];
let orders: Order[] = [...INITIAL_ORDERS];
let batches: ProductionBatch[] = [...INITIAL_BATCHES];
let securityAudits: AISecurityAudit[] = [...INITIAL_SECURITY_AUDITS];
let notifications: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'New Wholesale Order Placed!',
    message: 'Mithila Traders placed Order #SK-2026-1001 worth ₹7,398.60 in Darbhanga.',
    targetRole: 'ADMIN',
    createdAt: new Date().toISOString(),
    read: false,
    orderId: 'ord-1001'
  }
];

// OTP Memory Store
const otpStore: Record<string, string> = {};

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'MOCK_KEY_FOR_DEV',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build'
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // -------------------------------------------------------------
  // API ROUTES
  // -------------------------------------------------------------

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: 'SK & SK Enterprise ERP' });
  });

  // 1. Auth & OTP Endpoints
  app.post('/api/auth/send-otp', (req, res) => {
    const { phone } = req.body;
    if (!phone || phone.length < 10) {
      return res.status(400).json({ error: 'Valid 10-digit phone number is required' });
    }
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[phone] = generatedOtp;

    // Simulate OTP sending to customer phone in Bihar
    console.log(`[OTP Gateway] Sent OTP ${generatedOtp} to +91-${phone}`);
    res.json({
      success: true,
      message: `OTP sent to +91 ${phone}`,
      debugOtp: generatedOtp // Provided for smooth testing demo
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const { phone, otp } = req.body;
    const storedOtp = otpStore[phone];

    // Accept debug OTP '123456' or matching stored OTP
    if (otp === '123456' || (storedOtp && storedOtp === otp)) {
      delete otpStore[phone];
      let user = users.find(u => u.phone === phone);
      if (!user) {
        user = {
          id: `user-${Date.now()}`,
          name: `Customer ${phone.slice(-4)}`,
          phone,
          role: 'RETAILER', // Default profile until configured
          verified: true,
          address: 'Darbhanga, Bihar',
          district: 'Darbhanga',
          pincode: '846001'
        };
        users.push(user);
      } else {
        user.verified = true;
      }
      return res.json({ success: true, user });
    } else {
      return res.status(400).json({ error: 'Invalid or expired OTP code. Try 123456 for instant testing.' });
    }
  });

  app.get('/api/users', (req, res) => {
    res.json(users);
  });

  app.post('/api/users/role', (req, res) => {
    const { userId, role } = req.body;
    const user = users.find(u => u.id === userId);
    if (user) {
      user.role = role;
      return res.json({ success: true, user });
    }
    res.status(404).json({ error: 'User not found' });
  });

  // 2. Product Catalog API (With Multi-Profile Price Filtering Rules)
  app.get('/api/products', (req, res) => {
    const role = (req.query.role as string) || 'RETAILER';

    // Strip non-permitted prices according to profile
    const sanitizedProducts = products.map(prod => ({
      ...prod,
      variants: prod.variants.map(v => {
        if (role === 'RETAILER') {
          return {
            id: v.id,
            sku: v.sku,
            variantName: v.variantName,
            capacityOrSize: v.capacityOrSize,
            typeVariant: v.typeVariant,
            retailPrice: v.retailPrice,
            stockQty: v.stockQty,
            costPrice: 0,
            wholesalePrice: 0
          };
        } else if (role === 'WHOLESALER') {
          return {
            id: v.id,
            sku: v.sku,
            variantName: v.variantName,
            capacityOrSize: v.capacityOrSize,
            typeVariant: v.typeVariant,
            wholesalePrice: v.wholesalePrice,
            retailPrice: v.retailPrice,
            stockQty: v.stockQty,
            costPrice: 0
          };
        }
        // Admin or Staff sees all 3 prices
        return v;
      })
    }));

    res.json(sanitizedProducts);
  });

  app.post('/api/products', (req, res) => {
    const newProduct = req.body as Product;
    products.push(newProduct);
    res.json({ success: true, product: newProduct });
  });

  app.put('/api/products/:id', (req, res) => {
    const { id } = req.params;
    const index = products.findIndex(p => p.id === id);
    if (index !== -1) {
      products[index] = { ...products[index], ...req.body };
      return res.json({ success: true, product: products[index] });
    }
    res.status(404).json({ error: 'Product not found' });
  });

  // 3. Pincodes API (Serviceability in Bihar districts)
  app.get('/api/pincodes', (req, res) => {
    res.json(pincodes);
  });

  app.post('/api/pincodes', (req, res) => {
    const { pincode, district, areaName, isAvailable, estimatedDeliveryHours } = req.body;
    const existing = pincodes.find(p => p.pincode === pincode);
    if (existing) {
      existing.district = district;
      existing.areaName = areaName;
      existing.isAvailable = isAvailable;
      existing.estimatedDeliveryHours = estimatedDeliveryHours;
    } else {
      pincodes.push({ pincode, district, areaName, isAvailable, estimatedDeliveryHours });
    }
    res.json({ success: true, pincodes });
  });

  // 4. Orders & FIFO Stock Deduction API
  app.get('/api/orders', (req, res) => {
    res.json(orders);
  });

  app.post('/api/orders', (req, res) => {
    const { customerId, customerName, customerPhone, customerRole, address, district, pincode, items, paymentMethod } = req.body;

    // Verify Pincode Serviceability
    const pincodeCheck = pincodes.find(p => p.pincode === pincode && p.isAvailable);
    if (!pincodeCheck) {
      return res.status(400).json({ error: `Delivery is currently not available for pincode ${pincode} in ${district}` });
    }

    // Calculate totals & deduct stock using FIFO batch strategy
    let subtotal = 0;
    const processedItems = items.map((item: any) => {
      const lineTotal = item.unitPrice * item.quantity;
      subtotal += lineTotal;

      // Deduct stock from variants & FIFO batches
      const prod = products.find(p => p.id === item.productId);
      if (prod) {
        const v = prod.variants.find(varItem => varItem.id === item.variantId);
        if (v) {
          v.stockQty = Math.max(0, v.stockQty - item.quantity);
        }
      }

      // Deduct from batch
      const targetBatch = batches.find(b => b.variantId === item.variantId && b.remainingQty > 0);
      if (targetBatch) {
        targetBatch.remainingQty = Math.max(0, targetBatch.remainingQty - item.quantity);
      }

      return { ...item, totalPrice: lineTotal };
    });

    const discountPercent = customerRole === 'WHOLESALER' ? 5 : 0;
    const discountAmount = Math.round((subtotal * discountPercent) / 100);
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = Math.round(taxableAmount * 0.18 * 100) / 100; // 18% GST
    const grandTotal = taxableAmount + taxAmount;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      invoiceNo: `SK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: customerId || 'user-guest',
      customerName: customerName || 'Valued Customer',
      customerPhone: customerPhone || '9999999999',
      customerRole: customerRole || 'RETAILER',
      address: address || 'Bihar Local Address',
      district: district || 'Darbhanga',
      pincode,
      items: processedItems,
      subtotal,
      discountPercent,
      discountAmount,
      taxAmount,
      grandTotal,
      status: 'Placed',
      paymentMethod: paymentMethod || 'Cash on Delivery',
      paymentStatus: 'Pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    orders.unshift(newOrder);

    // Create Notification Events for Admin, Staff & Customer
    const adminNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      title: '🚨 New Order Received!',
      message: `Order ${newOrder.invoiceNo} placed by ${newOrder.customerName} (${newOrder.customerRole}) for ₹${newOrder.grandTotal.toFixed(2)} in ${district} (${pincode}).`,
      targetRole: 'ADMIN',
      createdAt: new Date().toISOString(),
      read: false,
      orderId: newOrder.id
    };

    notifications.unshift(adminNotif);

    res.json({
      success: true,
      order: newOrder,
      message: 'Order placed successfully! Delivery staff will verify your order.'
    });
  });

  app.put('/api/orders/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, staffName, staffPhone } = req.body;
    const order = orders.find(o => o.id === id);
    if (order) {
      order.status = status;
      if (staffName) order.assignedStaffName = staffName;
      if (staffPhone) order.assignedStaffPhone = staffPhone;
      order.updatedAt = new Date().toISOString();

      // Notify customer
      notifications.unshift({
        id: `notif-${Date.now()}`,
        title: `Order Status Update: ${status}`,
        message: `Your Order ${order.invoiceNo} is now: ${status}. Assigned Staff: ${order.assignedStaffName || 'Ramesh Singh'}.`,
        targetRole: 'CUSTOMER',
        createdAt: new Date().toISOString(),
        read: false,
        orderId: order.id
      });

      return res.json({ success: true, order });
    }
    res.status(404).json({ error: 'Order not found' });
  });

  // 5. Batches API
  app.get('/api/batches', (req, res) => {
    res.json(batches);
  });

  app.post('/api/batches', (req, res) => {
    const { productId, productName, variantId, variantName, initialQty } = req.body;
    const newBatch: ProductionBatch = {
      id: `batch-${Date.now()}`,
      batchNumber: `BATCH-${new Date().toISOString().slice(2,10).replace(/-/g,'')}-${Math.floor(100 + Math.random() * 900)}`,
      productId,
      productName,
      variantId,
      variantName,
      initialQty: Number(initialQty),
      remainingQty: Number(initialQty),
      manufacturedDate: new Date().toISOString().slice(0, 10)
    };

    // Increment stock in product variant
    const prod = products.find(p => p.id === productId);
    if (prod) {
      const v = prod.variants.find(varItem => varItem.id === variantId);
      if (v) {
        v.stockQty += Number(initialQty);
      }
    }

    batches.unshift(newBatch);
    res.json({ success: true, batch: newBatch });
  });

  // 6. Notifications API
  app.get('/api/notifications', (req, res) => {
    res.json(notifications);
  });

  // 7. Gemini AI Security Audit Scanner
  app.get('/api/ai/security-audit', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ audits: securityAudits, isMock: true });
      }

      const prompt = `You are a Lead AI Cybersecurity Auditor for SK & SK Enterprise E-Commerce ERP. Analyze the following operational parameters and output a JSON array of security audits:
      - Total Orders Processed: ${orders.length}
      - Total Registered Customers: ${users.length}
      - Multi-Profile Price Tier Rules: Cost Price (Admin), Wholesale Price (Wholesaler), Retail Price (Retailer).
      - Target Bihar Pincodes: ${pincodes.map(p => p.pincode).join(', ')}.

      Format response as a JSON array with objects containing:
      threatType ("Price Manipulation Prevention" | "Location Abuse Check" | "Order Anomaly Detection" | "OTP Authentication Verification"),
      severity ("Passed" | "Low" | "Medium" | "High"),
      details (short explanation),
      recommendation (actionable advice),
      score (0 to 100).`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json'
        }
      });

      const parsed = JSON.parse(response.text || '[]');
      const formattedAudits: AISecurityAudit[] = parsed.map((item: any, idx: number) => ({
        auditId: `sec-ai-${Date.now()}-${idx}`,
        timestamp: new Date().toISOString(),
        threatType: item.threatType || 'Price Manipulation Prevention',
        severity: item.severity || 'Passed',
        details: item.details || 'AI System Integrity verified successfully.',
        recommendation: item.recommendation || 'Continue routine background security sweeps.',
        score: item.score || 98
      }));

      securityAudits = [...formattedAudits, ...securityAudits.slice(0, 5)];
      res.json({ audits: securityAudits, isMock: false });
    } catch (err: any) {
      console.error('Gemini AI Security Audit Error:', err);
      res.json({ audits: securityAudits, isMock: true, error: err.message });
    }
  });

  // 8. Gemini AI Customer Support Chat Endpoint (Bihar Local Assistant)
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { userMessage, userRole, pincode } = req.body;

      if (!process.env.GEMINI_API_KEY) {
        return res.json({
          reply: `[SK Assistant] Namaste! For ${pincode || 'Darbhanga/Madhubani/Supaul'}, Harpic 500ml is ₹${userRole === 'WHOLESALER' ? '78 (Wholesale)' : '92 (Retail)'} and White Phenyl 1L is ₹${userRole === 'WHOLESALER' ? '90' : '115'}. Delivery available in 12-24 hours!`
        });
      }

      const catalogInfo = products.map(p => 
        `${p.name}: ` + p.variants.map(v => 
          `${v.variantName} (Wholesale: ₹${v.wholesalePrice}, Retail: ₹${v.retailPrice}, Stock: ${v.stockQty})`
        ).join(', ')
      ).join('\n');

      const systemPrompt = `You are SK Assistant, a polite, helpful local B2B/B2C sales assistant for SK & SK Enterprise selling Harpic, Phenyl (Black & White), Hand Sanitizer, Toilet Cleaner, and Acid in Bihar (Darbhanga, Madhubani, Supaul).
      Current Customer Profile: ${userRole || 'RETAILER'} at Pincode: ${pincode || '846001'}.
      Catalog:
      ${catalogInfo}

      Rule 1: If user is WHOLESALER, emphasize wholesale bulk prices and savings.
      Rule 2: If user is RETAILER, show retail prices.
      Rule 3: Answer politely in clear English/Hindi mixture appropriate for Bihar merchants. Keep responses under 3 sentences.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: userMessage,
        config: {
          systemInstruction: systemPrompt
        }
      });

      res.json({ reply: response.text });
    } catch (err: any) {
      console.error('Gemini Chat Assistant Error:', err);
      res.json({ reply: 'Namaste! We deliver Harpic, Phenyl & Sanitizers across Darbhanga, Madhubani & Supaul within 24 hours. Please check our product catalog above.' });
    }
  });

  // -------------------------------------------------------------
  // VITE MIDDLEWARE SETUP
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SK Enterprise Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
