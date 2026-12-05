/**
 * prisma/seed-data.ts
 * The fixed "catalog" behind the demo: 6 locations, 5 categories x 12 products and
 * one demo user per role. The companies and suppliers are fictional.
 * seed.ts uses this to simulate 90 days of stock movements.
 *
 * Extra fields used only by the simulation (not stored in the database):
 *   - Location.code / demandFactor: short code for references, and how busy the site is
 *   - Product.demand: average units sold per day at a typical store
 */
import type { LocationType, Role } from '../src/domain/constants';

export interface SeedLocation {
  code: string;
  name: string;
  type: LocationType;
  city: string;
  region: string;
  demandFactor: number;
}

export const LOCATIONS: SeedLocation[] = [
  { code: 'MUM', name: 'Mumbai Central Warehouse', type: 'Warehouse', city: 'Mumbai', region: 'West', demandFactor: 2.0 },
  { code: 'DEL', name: 'Delhi North Warehouse', type: 'Warehouse', city: 'Delhi', region: 'North', demandFactor: 1.6 },
  { code: 'BLR', name: 'Bengaluru Indiranagar Store', type: 'Store', city: 'Bengaluru', region: 'South', demandFactor: 1.2 },
  { code: 'CHE', name: 'Chennai T. Nagar Store', type: 'Store', city: 'Chennai', region: 'South', demandFactor: 0.9 },
  { code: 'PUN', name: 'Pune Koregaon Park Store', type: 'Store', city: 'Pune', region: 'West', demandFactor: 1.0 },
  { code: 'KOL', name: 'Kolkata Park Street Store', type: 'Store', city: 'Kolkata', region: 'East', demandFactor: 0.8 },
];

export interface SeedCategory {
  name: string;
  skuPrefix: string;
  suppliers: [string, string];
  /** [name, unitCost ₹, unitPrice ₹, avg daily demand per store] */
  products: [string, number, number, number][];
}

export const CATEGORIES: SeedCategory[] = [
  {
    name: 'Electronics',
    skuPrefix: 'ELE',
    suppliers: ['Zenith Electronics Distributors', 'Apex Tech Supply'],
    products: [
      ['Wireless Mouse', 450, 799, 4],
      ['Mechanical Keyboard', 2200, 3499, 1.5],
      ['27" LED Monitor', 11500, 15999, 0.6],
      ['USB-C Charger 65W', 900, 1599, 3],
      ['Bluetooth Earbuds', 1300, 2499, 3.5],
      ['Power Bank 10000mAh', 750, 1299, 3],
      ['HDMI Cable 2m', 120, 299, 5],
      ['Smart LED Bulb', 320, 599, 4],
      ['Webcam 1080p', 1600, 2799, 1],
      ['Portable SSD 1TB', 5200, 7499, 0.8],
      ['Smartwatch', 2800, 4999, 1.2],
      ['Wi-Fi Router', 1900, 3199, 1],
    ],
  },
  {
    name: 'Home & Kitchen',
    skuPrefix: 'HOM',
    suppliers: ['HomeCraft Supplies', 'KitchenPro India'],
    products: [
      ['Non-Stick Fry Pan 28cm', 650, 1199, 2.5],
      ['Pressure Cooker 5L', 1400, 2399, 1.5],
      ['Steel Water Bottle 1L', 280, 549, 6],
      ['Mixer Grinder 750W', 2600, 4199, 0.8],
      ['Electric Kettle 1.5L', 700, 1299, 2],
      ['Glass Food Containers (Set of 3)', 450, 849, 3],
      ['Cotton Bedsheet Double', 600, 1099, 2.5],
      ['Microfiber Towel Set', 380, 699, 3],
      ['Dinner Set 18-Piece', 1800, 3199, 0.7],
      ['LED Desk Lamp', 550, 999, 1.5],
      ['Storage Basket', 220, 449, 3],
      ['Chef Knife 8-inch', 400, 799, 1.5],
    ],
  },
  {
    name: 'Apparel',
    skuPrefix: 'APP',
    suppliers: ['Threadline Apparel', 'UrbanWeave Textiles'],
    products: [
      ["Men's Cotton T-Shirt", 220, 499, 9],
      ["Women's Kurta", 450, 999, 5],
      ['Denim Jeans', 650, 1499, 4],
      ['Running Shoes', 1200, 2499, 2],
      ['Hooded Sweatshirt', 550, 1199, 2.5],
      ['Formal Shirt', 480, 1099, 3.5],
      ['Sports Socks (3 Pack)', 120, 299, 7],
      ['Leather Belt', 260, 599, 2.5],
      ['Rain Jacket', 700, 1499, 1.5],
      ['Cotton Saree', 900, 1899, 1.8],
      ["Kids' Shorts", 150, 349, 4],
      ['Woollen Scarf', 240, 549, 1.2],
    ],
  },
  {
    name: 'Grocery',
    skuPrefix: 'GRO',
    suppliers: ['FreshFields Foods', 'Sunrise Staples'],
    products: [
      ['Basmati Rice 5kg', 420, 649, 14],
      ['Toor Dal 1kg', 110, 165, 18],
      ['Sunflower Oil 1L', 125, 179, 20],
      ['Whole Wheat Atta 10kg', 340, 489, 10],
      ['Assam Tea 500g', 180, 275, 12],
      ['Instant Coffee 100g', 230, 349, 8],
      ['Sugar 1kg', 38, 52, 22],
      ['Almonds 500g', 380, 599, 6],
      ['Rolled Oats 1kg', 140, 219, 7],
      ['Honey 500g', 160, 259, 5],
      ['Turmeric Powder 200g', 45, 79, 11],
      ['Pasta 500g', 70, 119, 9],
    ],
  },
  {
    name: 'Personal Care',
    skuPrefix: 'PER',
    suppliers: ['CareWell Distributors', 'PureGlow Cosmetics'],
    products: [
      ['Herbal Shampoo 340ml', 150, 249, 9],
      ['Aloe Vera Face Wash 100ml', 90, 169, 10],
      ['Toothpaste 150g', 55, 99, 16],
      ['Bath Soap (Pack of 4)', 110, 185, 12],
      ['Body Lotion 400ml', 190, 329, 6],
      ['Hand Sanitizer 500ml', 95, 175, 7],
      ['Electric Trimmer', 900, 1599, 1],
      ['Sunscreen SPF 50', 220, 399, 4],
      ['Deodorant 150ml', 120, 219, 8],
      ['Hair Oil 300ml', 105, 185, 9],
      ['Shaving Foam', 75, 139, 5],
      ['Lip Balm', 50, 99, 7],
    ],
  },
];

export interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
  /** Managers only: the location code they manage. */
  locationCode?: string;
}

/** Demo logins (also listed in the README). Demo-only passwords; never reuse them. */
export const DEMO_USERS: SeedUser[] = [
  { name: 'Priya Sharma', email: 'planner@demo.local', password: 'Planner@123', role: 'Planner' },
  { name: 'Arjun Mehta', email: 'manager@demo.local', password: 'Manager@123', role: 'Manager', locationCode: 'BLR' },
  { name: 'Kavita Rao', email: 'opshead@demo.local', password: 'OpsHead@123', role: 'OpsHead' },
];
