const products = [
  {
    title: "Nike Air Max",

    slug: "nike-air-max",

    description:
      "کفش Nike Air Max با طراحی مدرن، رویه تنفس‌پذیر و کفی نرم، مناسب استفاده روزمره و فعالیت‌های ورزشی است.",

    price: 3500000,

    discountPrice: 4200000,

    images: ["/products/nike-air-max-1.webp", "/products/nike-air-max-2.webp"],

    brand: "Nike",

    category: "پوشاک",

    colors: ["#000000", "#ffffff", "#ef4444"],

    sizes: ["40", "41", "42", "43", "44"],

    specifications: {
      material: "Leather",
      weight: "700g",
      country: "Vietnam",
    },

    stock: 20,

    rating: 4.8,

    isFeatured: true,
  },
  {
    title: "Smart Watch",

    slug: "smart-watch",

    description:
      "ساعت هوشمند با نمایشگر AMOLED، پایش سلامتی و عمر باتری طولانی.",

    price: 1800000,

    discountPrice: 2100000,

    images: ["/products/smart-watch-1.webp", "/products/smart-watch-2.webp"],

    brand: "Apple",

    category: "موبایل",

    colors: ["#000000", "#3b82f6"],

    sizes: [],

    specifications: {
      display: "AMOLED",
      battery: "7 Days",
      bluetooth: "5.3",
    },

    stock: 35,

    rating: 4.6,

    isFeatured: false,
  },
  {
    title: "Adidas Ultraboost",

    slug: "adidas-ultraboost",

    description: "کفش رانینگ آدیداس با طراحی سبک و راحت برای استفاده روزمره.",

    price: 4200000,

    discountPrice: 4800000,

    images: ["/products/adidas-ultraboost-1.webp", "/products/adidas-ultraboost-2.webp"],

    brand: "Adidas",

    category: "پوشاک",

    colors: ["#000000", "#ffffff"],

    sizes: ["40", "41", "42", "43"],

    specifications: {
      material: "Mesh",
      weight: "680g",
      country: "Indonesia",
    },

    stock: 18,

    rating: 4.9,

    isFeatured: true,
  },

  {
    title: "Puma RS-X",

    slug: "puma-rs-x",

    description: "کفش اسپرت پوما مناسب استفاده روزانه.",

    price: 3300000,

    discountPrice: 3700000,

    images: ["/products/puma-rs-x-1.webp", "/products/puma-rs-x-2.webp"],

    brand: "Puma",

    category: "پوشاک",

    colors: ["#ffffff", "#2563eb"],

    sizes: ["41", "42", "43", "44"],

    specifications: {
      material: "Textile",
      weight: "720g",
      country: "Vietnam",
    },

    stock: 22,

    rating: 4.5,

    isFeatured: false,
  },
  {
    title: "iPhone 16 Pro",
    slug: "iphone-16-pro",

    price: 69000000,
    discountPrice: 72000000,

    category: "موبایل",
    brand: "Apple",

    images: ["/products/iphone-16-pro-1.webp", "/products/iphone-16-pro-2.webp"],

    rating: 4.9,

    colors: ["#000000", "#e5e7eb"],
    sizes: [],

    stock: 18,

    description: "آیفون ۱۶ پرو با پردازنده نسل جدید و دوربین حرفه‌ای.",

    specifications: {
      storage: "256GB",
      ram: "8GB",
      display: "6.3 inch",
    },

    isFeatured: true,
  },
  {
    title: "Samsung Galaxy S25",
    slug: "samsung-galaxy-s25",

    price: 48000000,
    discountPrice: 51000000,

    category: "موبایل",
    brand: "Samsung",

    images: ["/products/samsung-galaxy-s25-1.webp", "/products/samsung-galaxy-s25-2.webp"],

    rating: 4.8,

    colors: ["#000000", "#2563eb"],
    sizes: [],

    stock: 22,

    description: "پرچمدار سامسونگ با نمایشگر AMOLED و دوربین قدرتمند.",

    specifications: {
      storage: "256GB",
      ram: "12GB",
      display: "6.8 inch",
    },

    isFeatured: false,
  },
  {
    title: "Sony WH-1000XM5",
    slug: "sony-wh-1000xm5",

    price: 16500000,
    discountPrice: 18200000,

    category: "هدفون",
    brand: "Sony",

    images: ["/products/sony-wh-1000xm5-1.webp", "/products/sony-wh-1000xm5-2.webp"],

    rating: 4.9,

    colors: ["#000000", "#d1d5db"],
    sizes: [],

    stock: 35,

    description: "هدفون بی‌سیم با حذف نویز حرفه‌ای و کیفیت صدای عالی.",

    specifications: {
      battery: "30 Hours",
      bluetooth: "5.3",
      weight: "250g",
    },

    isFeatured: true,
  },
  {
    title: "MacBook Air M4",
    slug: "macbook-air-m4",

    price: 82000000,
    discountPrice: 86000000,

    category: "لپ تاپ",
    brand: "Apple",

    images: ["/products/macbook-air-m4-1.webp", "/products/macbook-air-m4-2.webp"],

    rating: 4.9,

    colors: ["#d1d5db", "#374151"],
    sizes: [],

    stock: 9,

    description:
      "مک‌بوک ایر M4 با طراحی باریک، پردازنده قدرتمند و عمر باتری بالا.",

    specifications: {
      cpu: "Apple M4",
      ram: "16GB",
      storage: "512GB SSD",
    },

    isFeatured: true,
  },
  {
    title: "ASUS ROG Strix",
    slug: "asus-rog-strix",

    price: 97000000,
    discountPrice: 102000000,

    category: "لپ تاپ",
    brand: "Asus",

    images: ["/products/asus-rog-strix-1.webp", "/products/asus-rog-strix-2.webp"],

    rating: 4.8,

    colors: ["#111827"],
    sizes: [],

    stock: 6,

    description: "لپ‌تاپ گیمینگ ایسوس با کارت گرافیک قدرتمند.",

    specifications: {
      cpu: "Core i9",
      ram: "32GB",
      storage: "1TB SSD",
    },

    isFeatured: false,
  },
  {
    title: "Reebok Classic",
    slug: "reebok-classic",

    price: 2900000,
    discountPrice: 3400000,

    category: "پوشاک",
    brand: "Reebok",

    images: ["/products/reebok-classic-1.webp", "/products/reebok-classic-2.webp"],

    rating: 4.4,

    colors: ["#ffffff", "#000000"],
    sizes: ["40", "41", "42", "43"],

    stock: 30,

    description: "کفش کلاسیک ریباک مناسب استفاده روزمره.",

    specifications: {
      material: "Leather",
      weight: "650g",
      country: "Vietnam",
    },

    isFeatured: false,
  },
  {
    title: "New Balance 530",
    slug: "new-balance-530",

    price: 3900000,
    discountPrice: 4500000,

    category: "پوشاک",
    brand: "New Balance",

    images: ["/products/new-balance-530-1.webp", "/products/new-balance-530-2.webp"],

    rating: 4.7,

    colors: ["#e5e7eb", "#6b7280"],
    sizes: ["40", "41", "42", "43", "44"],

    stock: 26,

    description: "کفش نیوبالانس مناسب پیاده‌روی و استفاده روزمره.",

    specifications: {
      material: "Mesh",
      weight: "670g",
      country: "Indonesia",
    },

    isFeatured: true,
  },
  {
    title: "PlayStation 5",
    slug: "playstation-5",

    price: 42000000,
    discountPrice: 45000000,

    category: "گیم",
    brand: "Sony",

    images: ["/products/playstation-5-1.webp", "/products/playstation-5-2.webp"],

    rating: 4.9,

    colors: ["#ffffff"],
    sizes: [],

    stock: 15,

    description: "کنسول بازی پلی‌استیشن ۵ با قدرت پردازشی بالا.",

    specifications: {
      storage: "1TB",
      resolution: "4K",
      fps: "120",
    },

    isFeatured: true,
  },
  {
    title: "Xbox Series X",
    slug: "xbox-series-x",

    price: 39000000,
    discountPrice: 41500000,

    category: "گیم",
    brand: "Microsoft",

    images: ["/products/xbox-series-x-1.webp", "/products/xbox-series-x-2.webp"],

    rating: 4.8,

    colors: ["#111827"],
    sizes: [],

    stock: 13,

    description: "کنسول Xbox Series X مناسب اجرای بازی‌های نسل جدید.",

    specifications: {
      storage: "1TB",
      resolution: "4K",
      fps: "120",
    },

    isFeatured: false,
  },
  {
    title: "Philips Air Fryer",
    slug: "philips-air-fryer",

    price: 9800000,
    discountPrice: 11200000,

    category: "خانه",
    brand: "Philips",

    images: ["/products/philips-air-fryer-1.webp", "/products/philips-air-fryer-2.webp"],

    rating: 4.7,

    colors: ["#000000"],
    sizes: [],

    stock: 19,

    description: "سرخ‌کن بدون روغن فیلیپس با ظرفیت بالا و مصرف انرژی کم.",

    specifications: {
      power: "2000W",
      capacity: "6L",
      warranty: "18 Months",
    },

    isFeatured: true,
  },
  {
    title: "Samsung Buds 3 Pro",
    slug: "samsung-buds-3-pro",

    price: 8900000,
    discountPrice: 9600000,

    category: "هدفون",
    brand: "Samsung",

    images: ["/products/samsung-buds-3-pro-1.webp", "/products/samsung-buds-3-pro-2.webp"],

    rating: 4.8,

    colors: ["#ffffff", "#374151"],
    sizes: [],

    stock: 28,

    description: "هدفون بی‌سیم سامسونگ با حذف نویز فعال و کیفیت صدای عالی.",

    specifications: {
      battery: "32 Hours",
      bluetooth: "5.4",
      weight: "52g",
    },

    isFeatured: false,
  },
];

export default products;
