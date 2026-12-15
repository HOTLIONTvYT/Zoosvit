const NOVA_POSHTA_API_KEY = "8c2559e6a23f3ee363b1dd4fa9c98c95defcd7d0";
// Вставте URL і anon/public key проєкту Supabase:
const SUPABASE_URL = "https://gcqvtbngolqsmclrscyw.supabase.co";
const SUPABASE_KEY = "sb_publishable_advejBktcwl7Pf4Oie_L3w_LZ8XazeT";
let supabaseClient = null;
let supabaseLoadPromise = null;
const UA_PHONE_ERROR = "Введіть реальний український номер телефону (9 цифр після +380)";
const REAL_EMAIL_ERROR = "Введіть реальну електронну пошту (наприклад, gmail.com або ukr.net)";
const BLOCKED_EMAIL_DOMAINS = new Set([
  "test.com",
  "example.com",
  "mailinator.com",
  "temp-mail.org",
  "10minutemail.com",
  "yopmail.com",
  "guerrillamail.com",
  "fake.com",
  "qwerty.com",
  "asdf.com"
]);
const EMAIL_DOMAIN_TYPOS = {
  "gmal.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.co": "gmail.com",
  "ukr.nt": "ukr.net",
  "ukr.ne": "ukr.net",
  "ukr.nrt": "ukr.net"
};

function normalizeEmailTypos(email) {
  const normalized = String(email ?? "").trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex < 1) return normalized;
  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  return `${local}@${EMAIL_DOMAIN_TYPOS[domain] || domain}`;
}

function isValidRealEmail(email) {
  const normalized = normalizeEmailTypos(email);
  const match = normalized.match(/^([^@\s]+)@([^@\s]+)$/);
  if (!match) return false;
  const [, local, domain] = match;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) return false;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain)) return false;
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
  return !/^(?:test|123|qwe|asd)(?:[0-9._-]*)$/i.test(local);
}

function validateRealEmailInput(input) {
  input.value = normalizeEmailTypos(input.value);
  return isValidRealEmail(input.value);
}

function isValidUaPhone(phone) {
  const normalizedPhone = String(phone ?? "").replace(/[\s()-]/g, "").replace(/^\+/, "");
  const normalizedWithLeadingZero = normalizedPhone.replace(/^3800(?=39)/, "380");
  if (!/^380(?:39|50|63|66|67|68|73|75|77|91|92|93|94|95|96|97|98|99)\d{7}$/.test(normalizedWithLeadingZero)) {
    return false;
  }
  return !/^(\d)\1{6}$/.test(normalizedWithLeadingZero.slice(5));
}

function extractUaPhoneDigits(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("380039")) digits = digits.slice(4);
  else if (digits.startsWith("380")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 9);
}

function formatUaPhone(value) {
  const digits = extractUaPhoneDigits(value);
  if (!digits) return "";
  let formatted = `+380 (${digits.slice(0, 2)}`;
  if (digits.length === 2) return `${formatted})`;
  formatted += `) ${digits.slice(2, 5)}`;
  if (digits.length > 5) formatted += `-${digits.slice(5, 7)}`;
  if (digits.length > 7) formatted += `-${digits.slice(7, 9)}`;
  return formatted;
}

function setPhoneInputValue(input, value) {
  input.value = formatUaPhone(value);
}

function initPhoneMasks() {
  const prefix = "+380 (";
  document.querySelectorAll('input[type="tel"]').forEach((input) => {
    input.maxLength = 19;
    input.addEventListener("focus", () => {
      input.value = formatUaPhone(input.value) || prefix;
      input.setSelectionRange(input.value.length, input.value.length);
    });
    input.addEventListener("click", () => {
      if (input.selectionStart < prefix.length) {
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
    input.addEventListener("keydown", (event) => {
      const start = input.selectionStart ?? 0;
      if ((event.key === "Backspace" && start <= prefix.length)
        || (event.key === "Delete" && start < prefix.length)) {
        event.preventDefault();
      }
    });
    input.addEventListener("input", () => {
      input.value = formatUaPhone(input.value) || prefix;
    });
  });
}

function initEmailNormalization() {
  document.querySelectorAll('input[type="email"]').forEach((input) => {
    input.addEventListener("blur", () => {
      input.value = normalizeEmailTypos(input.value);
    });
  });
}

function translateError(err) {
  const text = String(err?.message || err || "");
  if (text.includes("Invalid login credentials")) return "Невірний email або пароль";
  if (text.includes("User already registered")) return "Користувач із таким email вже зареєстрований";
  if (text.includes("Password should be at least")) return "Пароль має містити щонайменше 6 символів";
  if (text.includes("Failed to fetch")) return "Помилка з'єднання з сервером. Перевірте інтернет";
  return "Сталася технічна помилка при обробці запиту. Спробуйте ще раз або зв'яжіться з нами.";
}

function showError(element, err) {
  console.error("ZooSvit error:", err);
  element.textContent = translateError(err);
  element.classList.add("form-message", "error");
  element.classList.remove("success");
}

const menuBtn = document.getElementById("menuBtn");
const navLinks = document.getElementById("navLinks");

if (menuBtn && navLinks) {
  menuBtn.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(isOpen));
    menuBtn.setAttribute("aria-label", isOpen ? "Закрити меню" : "Відкрити меню");
  });
}

const products = window.products;

const audienceNames = {
  dogs: "Собаки",
  cats: "Коти",
  birds: "Птахи",
  rodents: "Гризуни",
  fish: "Риби",
  reptiles: "Рептилії",
  ferrets: "Тхори",
  "cats-dogs": "Коти; Собаки",
  other: "Інше"
};
const typeNames = {
  feed: "Корм",
  toys: "Іграшки",
  accessories: "Аксесуари",
  hygiene: "Гігієна",
  medicine: "Лікування",
  diagnostics: "Діагностика та обладнання",
  household: "Госптовари"
};
const brandNames = {
  dermoscent: "Dermoscent",
  hills: "Hill's",
  ownat: "Ownat",
  kong: "KONG",
  vetexpert: "VetExpert",
  sera: "Sera",
  "ever-clean": "Ever Clean",
  "la-normandise": "LA NORMANDISE",
  armhammer: "Arm & Hammer",
  francodex: "FRANCODEX",
  "mr-bandit": "Mr. Bandit",
  rogz: "Rogz",
  chuckit: "CHUCKIT!",
  "raw-paleo": "Raw Paleo",
  laikit: "ЛайKit",
  ceva: "Ceva",
  boehringer: "Boehringer Ingelheim",
  viyo: "Viyo"
};
let productOverrides = new Map();
let productOverridesLoadPromise = null;

const PRODUCT_BADGES = {
  sale: { text: "🔥 АКЦІЯ", className: "product-badge-sale" },
  hit: { text: "⭐ ХІТ", className: "product-badge-hit" },
  new: { text: "🆕 НОВИНКА", className: "product-badge-new" }
};

function createProductBadge(badge) {
  const badgeData = PRODUCT_BADGES[badge];
  if (!badgeData) return null;
  const element = document.createElement("span");
  element.className = `product-badge ${badgeData.className}`;
  element.textContent = badgeData.text;
  return element;
}

function applyProductOverrides(overrides) {
  productOverrides = new Map(overrides.map((override) => [String(override.product_id), override]));
  products.forEach((product) => {
    if (product.defaultPrice === undefined) product.defaultPrice = product.price;
    if (product.defaultInStock === undefined) product.defaultInStock = product.inStock;
    const override = productOverrides.get(String(product.id));
    if (!override) return;
    product.price = override.custom_price != null ? Number(override.custom_price) : product.defaultPrice;
    product.inStock = override.in_stock != null ? Boolean(override.in_stock) : product.defaultInStock;
    product.isHidden = Boolean(override.is_hidden);
    product.badge = override.badge || null;
    product.isPinned = Boolean(override.is_pinned);
  });
}

async function loadProductOverrides() {
  if (!productOverridesLoadPromise) {
    productOverridesLoadPromise = (async () => {
      try {
        const client = await getSupabaseClient();
        if (!client) return;
        const { data, error } = await client.from("product_overrides").select("*");
        if (error) throw error;
        applyProductOverrides(data || []);
      } catch (error) {
        console.error("Не вдалося завантажити product_overrides:", error);
      }
    })();
  }
  return productOverridesLoadPromise;
}

function openProductEditorModal(product, onSaved) {
  const existing = document.getElementById("productEditorModal");
  existing?.remove();
  const override = productOverrides.get(String(product.id)) || {};
  const modal = document.createElement("div");
  modal.id = "productEditorModal";
  modal.className = "product-editor-modal";
  modal.innerHTML = `
    <div class="product-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="productEditorTitle">
      <button type="button" class="product-editor-close" aria-label="Закрити">×</button>
      <h2 id="productEditorTitle">Редагування товару</h2>
      <p>${product.title}</p>
      <label>Ціна, грн<input name="customPrice" type="number" min="0" step="0.01" value="${override.custom_price ?? product.price ?? ""}"></label>
      <label class="product-editor-toggle"><input name="inStock" type="checkbox" ${override.in_stock ?? product.inStock ? "checked" : ""}>В наявності</label>
      <label class="product-editor-toggle"><input name="isHidden" type="checkbox" ${override.is_hidden ? "checked" : ""}>Приховати товар із вітрини</label>
      <label>Бейдж<select name="badge">
        <option value="">Без бейджа</option>
        <option value="sale" ${override.badge === "sale" ? "selected" : ""}>🔥 АКЦІЯ</option>
        <option value="hit" ${override.badge === "hit" ? "selected" : ""}>⭐ ХІТ</option>
        <option value="new" ${override.badge === "new" ? "selected" : ""}>🆕 НОВИНКА</option>
      </select></label>
      <label class="product-editor-toggle"><input name="isPinned" type="checkbox" ${override.is_pinned ? "checked" : ""}>Закріпити товар на початку каталогу</label>
      <p class="form-message" data-editor-message></p>
      <button type="button" class="button button-green" data-editor-save>Зберегти</button>
    </div>`;
  document.body.append(modal);
  const close = () => modal.remove();
  modal.querySelector(".product-editor-close").addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  modal.querySelector("[data-editor-save]").addEventListener("click", async () => {
    const message = modal.querySelector("[data-editor-message]");
    const customPrice = modal.querySelector('[name="customPrice"]').value;
    const payload = {
      product_id: String(product.id),
      custom_price: customPrice === "" ? null : Number(customPrice),
      in_stock: modal.querySelector('[name="inStock"]').checked,
      is_hidden: modal.querySelector('[name="isHidden"]').checked,
      badge: modal.querySelector('[name="badge"]').value || null,
      is_pinned: modal.querySelector('[name="isPinned"]').checked
    };
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error("Supabase не налаштовано");
      const { error } = await client.from("product_overrides").upsert(payload, { onConflict: "product_id" });
      if (error) throw error;
      productOverrides.set(String(product.id), payload);
      product.price = payload.custom_price ?? product.defaultPrice;
      product.inStock = payload.in_stock;
      product.isHidden = payload.is_hidden;
      product.badge = payload.badge;
      product.isPinned = payload.is_pinned;
      message.textContent = "Зміни збережено";
      message.className = "form-message success";
      onSaved?.();
      window.setTimeout(close, 550);
    } catch (error) {
      showError(message, error);
    }

  });
}

function createCatalogProductCard(product, onSaved) {
    const card = document.createElement("article");
    card.className = "product-card";
    const imageLink = document.createElement("a");
    imageLink.className = "product-card-link";
    imageLink.href = `product.html?id=${encodeURIComponent(product.id)}`;
    imageLink.setAttribute("aria-label", `Переглянути товар ${product.title}`);

    const info = document.createElement("div");
    info.className = "product-info";
    let image;
    if (product.image) {
      image = document.createElement("img");
      image.className = "product-image";
      image.src = product.image;
      image.alt = product.title;
      image.loading = "lazy";
      image.decoding = "async";
    } else {
      image = document.createElement("div");
      image.className = "product-image-placeholder";
      image.setAttribute("aria-hidden", "true");
      image.textContent = "Фото товару";
    }
    const labels = document.createElement("div");
    labels.className = "product-labels";
    const type = document.createElement("span");
    type.className = "product-label";
    type.textContent = typeNames[product.type] || "";
    const audience = document.createElement("span");
    audience.className = "product-label product-label-muted";
    audience.textContent = audienceNames[product.audience] || "";
    const brand = document.createElement("span");
    brand.className = "product-label product-label-muted";
    brand.textContent = brandNames[product.brand] || "";
    const title = document.createElement("h3");
    title.className = "product-title";
    title.textContent = product.title;
    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = product.price != null ? `${product.price} грн` : "Ціна уточнюється";
    const stock = document.createElement("p");
    const stockState = product.inStock === true ? "in-stock" : product.inStock === false ? "out-of-stock" : "stock-unknown";
    stock.className = `stock ${stockState}`;
    stock.textContent = product.inStock === true
      ? "Є в наявності"
      : product.inStock === false
        ? "Немає в наявності"
        : "Наявність уточнюється";

    labels.append(type, audience, brand);
    info.append(labels, title, price, stock);
    imageLink.append(image, info);
    card.append(imageLink);

    const badge = createProductBadge(product.badge);
    if (badge) card.appendChild(badge);

    const actions = document.createElement("div");
    actions.className = "product-actions";
    if (product.packaging?.length > 1) {
      const packaging = document.createElement("select");
      packaging.className = "packaging-select";
      packaging.setAttribute("aria-label", "Фасування");
      product.packaging.forEach((value) => {
        const option = document.createElement("option");
        option.textContent = value;
        packaging.appendChild(option);
      });
      actions.appendChild(packaging);
    } else if (product.packaging?.length === 1) {
      const packaging = document.createElement("span");
      packaging.className = "packaging-badge";
      packaging.textContent = product.packaging[0];
      actions.appendChild(packaging);
    }
    const buyButton = document.createElement("button");
    buyButton.className = "buy-button";
    buyButton.type = "button";
    buyButton.textContent = "Купити";
    buyButton.addEventListener("click", () => {
      addToCart(product);
    });
    buyButton.disabled = product.inStock === false;
    actions.appendChild(buyButton);
    card.appendChild(actions);
    if (authState?.profile.role === "sysadmin" && !clientViewMode) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "product-edit-button";
      editButton.textContent = "✏️";
      editButton.setAttribute("aria-label", `Редагувати товар ${product.title}`);
      editButton.addEventListener("click", () => openProductEditorModal(product, onSaved));
      card.appendChild(editButton);
    }
    return card;
  }

const productGrid = document.getElementById("productGrid");
let authState = null;
let clientViewMode = sessionStorage.getItem("zoosvit-client-view-mode") === "true";
document.body?.classList.toggle("client-view-mode", clientViewMode);

if (productGrid) {
  const searchInput = document.getElementById("headerSearchInput");
  const typeInputs = Array.from(document.querySelectorAll('input[name="productType"]'));
  const audienceInputs = Array.from(document.querySelectorAll('input[name="audience"]'));
  const brandInputs = Array.from(document.querySelectorAll('input[name="brand"]'));
  const priceRange = document.getElementById("priceRange");
  const priceOutput = document.getElementById("priceOutput");
  const resetFilters = document.getElementById("resetFilters");
  const productSort = document.getElementById("productSort");
  const emptyState = document.getElementById("emptyState");
  const emptyTitle = document.getElementById("emptyTitle");
  const emptyMessage = document.getElementById("emptyMessage");
  const resultsLabel = document.getElementById("resultsLabel");
  const headerSearchInput = document.getElementById("headerSearchInput");
  const mobileFilterButton = document.getElementById("mobileFilterButton");
  const mobileFilterClose = document.getElementById("mobileFilterClose");
  const mobileFilterApply = document.getElementById("mobileFilterApply");
  const mobileFilterReset = document.getElementById("mobileFilterReset");
  const catalogFilters = document.getElementById("catalogFilters");
  let smallCollection = false;

  function initMobileFilterDrawer() {
    if (!mobileFilterButton || !mobileFilterClose || !mobileFilterApply || !mobileFilterReset || !catalogFilters) return;
    const mobileMedia = window.matchMedia("(max-width: 768px)");
    const closeDrawer = () => {
      catalogFilters.classList.remove("open");
      document.body.classList.remove("mobile-filter-open");
      mobileFilterButton.setAttribute("aria-expanded", "false");
      if (mobileMedia.matches) catalogFilters.setAttribute("aria-hidden", "true");
    };
    const openDrawer = () => {
      catalogFilters.classList.add("open");
      document.body.classList.add("mobile-filter-open");
      mobileFilterButton.setAttribute("aria-expanded", "true");
      catalogFilters.setAttribute("aria-hidden", "false");
      mobileFilterClose.focus();
    };
    const syncMedia = () => {
      if (mobileMedia.matches) {
        catalogFilters.setAttribute("aria-hidden", String(!catalogFilters.classList.contains("open")));
      } else {
        catalogFilters.removeAttribute("aria-hidden");
        closeDrawer();
      }
    };
    mobileFilterButton.addEventListener("click", openDrawer);
    mobileFilterClose.addEventListener("click", closeDrawer);
    mobileFilterApply.addEventListener("click", closeDrawer);
    mobileFilterReset.addEventListener("click", () => {
      resetFilters.click();
      closeDrawer();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && catalogFilters.classList.contains("open")) closeDrawer();
    });
    mobileMedia.addEventListener("change", syncMedia);
    syncMedia();
  }

  function applyCatalogUrlFilters() {
    const params = new URLSearchParams(window.location.search);
    const pet = params.get("pet");
    const category = params.get("category");
    const audience = pet === "dog" ? "dogs" : pet === "cat" ? "cats" : pet === "small" ? "rodents" : null;
    const typeMap = {
      feed: "feed",
      medicine: "medicine",
      hygiene: "hygiene",
      toys: "toys",
      accessories: "accessories"
    };
    const type = typeMap[category] || null;
    const search = params.get("search");

    if (audience) {
      const input = audienceInputs.find((item) => item.value === audience);
      if (input) input.checked = true;
    }
    smallCollection = pet === "small";
    if (type) {
      const input = typeInputs.find((item) => item.value === type);
      if (input) input.checked = true;
    }
    if (category === "hits") {
      searchInput.value = "хіт";
    } else if (search) {
      searchInput.value = search;
    }
    if (headerSearchInput) {
      headerSearchInput.value = searchInput.value;
    }
  }

  function createProductCard(product) {
    return createCatalogProductCard(product, renderProducts);
  }

  function renderProducts() {
    const query = searchInput.value.trim().toLocaleLowerCase("uk");
    const selectedType = typeInputs.find((input) => input.checked)?.value || "all";
    const selectedAudience = audienceInputs.find((input) => input.checked)?.value || "all";
    const selectedBrand = brandInputs.find((input) => input.checked)?.value || "all";
    const maxPrice = Number(priceRange.value);
    const filteredProducts = products.filter((product) => {
      if (product.isHidden && (authState?.profile.role !== "sysadmin" || clientViewMode)) return false;
      const matchesType = selectedType === "all" || product.type === selectedType;
      const searchableText = `${product.title} ${product.description || ""}`.toLocaleLowerCase("uk");
      const matchesAudience = smallCollection
        ? searchableText.includes("гризун") || searchableText.includes("птах")
        : selectedAudience === "all"
          || product.audience === selectedAudience
          || product.audience === "cats-dogs";
      const matchesBrand = selectedBrand === "all" || product.brand === selectedBrand;
      const matchesPrice = product.price == null || product.price <= maxPrice;
      return matchesType && matchesAudience && matchesBrand && matchesPrice && searchableText.includes(query);
    });

    const sort = productSort.value;
    const sortProducts = (items) => {
      if (sort === "price-asc") items.sort((a, b) => (a.price || 0) - (b.price || 0));
      if (sort === "price-desc") items.sort((a, b) => (b.price || 0) - (a.price || 0));
      if (sort === "name-asc") items.sort((a, b) => a.title.localeCompare(b.title, "uk"));
    };
    const pinnedProducts = filteredProducts.filter((product) => product.isPinned);
    const regularProducts = filteredProducts.filter((product) => !product.isPinned);
    sortProducts(pinnedProducts);
    sortProducts(regularProducts);
    const orderedProducts = pinnedProducts.concat(regularProducts);

    productGrid.replaceChildren(...orderedProducts.map(createProductCard));
    resultsLabel.textContent = `Знайдено товарів: ${filteredProducts.length}`;
    emptyState.hidden = filteredProducts.length > 0;

    if (products.length === 0) {
      emptyTitle.textContent = "Каталог готується";
      emptyMessage.textContent = "Додайте товари до масиву products у файлі script.js.";
    } else {
      emptyTitle.textContent = "Товарів не знайдено";
      emptyMessage.textContent = "Спробуйте змінити пошуковий запит або категорію.";
    }
  }

  function updatePriceOutput() {
    const formattedPrice = new Intl.NumberFormat("uk-UA").format(Number(priceRange.value));
    priceOutput.textContent = `до ${formattedPrice} грн`;
  }

  typeInputs.forEach((input) => input.addEventListener("change", renderProducts));
  audienceInputs.forEach((input) => input.addEventListener("change", renderProducts));
  brandInputs.forEach((input) => input.addEventListener("change", renderProducts));
  priceRange.addEventListener("input", () => {
    updatePriceOutput();
    renderProducts();
  });
  searchInput.addEventListener("input", renderProducts);
  productSort.addEventListener("change", renderProducts);
  document.addEventListener("zoosvit-client-view-change", renderProducts);
  function resetCatalogFilters() {
    typeInputs.find((input) => input.value === "all").checked = true;
    audienceInputs.find((input) => input.value === "all").checked = true;
    brandInputs.find((input) => input.value === "all").checked = true;
    priceRange.value = priceRange.max;
    searchInput.value = "";
    productSort.value = "default";
    updatePriceOutput();
    renderProducts();
  }
  resetFilters.addEventListener("click", resetCatalogFilters);

  initMobileFilterDrawer();
  updatePriceOutput();
  applyCatalogUrlFilters();
  loadProductOverrides().then(() => {
    renderProducts();
    return refreshAuthState();
  }).then(renderProducts).catch((error) => {
    console.error(error);
  });
}

const productDetail = document.getElementById("productDetail");

if (productDetail) {
  loadProductOverrides().then(async () => {
  const productId = new URLSearchParams(window.location.search).get("id");
  const product = products.find((item) => String(item.id) === String(productId));
  const productTitle = document.getElementById("productTitle");
  const productPrice = document.getElementById("productPrice");
  const productDescription = document.getElementById("productDescription");
  const productType = document.getElementById("productType");
  const productAudience = document.getElementById("productAudience");
  const productBrand = document.getElementById("productBrand");
  const productBuyButton = document.getElementById("productBuyButton");
  const productStock = document.getElementById("productStock");
  const productImage = document.getElementById("productImage");
  const productImageFallback = document.getElementById("productImageFallback");
  const characteristicsList = document.getElementById("characteristicsList");
  const relatedProducts = document.getElementById("relatedProducts");
  const relatedProductsGrid = document.getElementById("relatedProductsGrid");
  const productReviewsAverage = document.getElementById("productReviewsAverage");
  const productReviewsCount = document.getElementById("productReviewsCount");
  const productReviewDistribution = document.getElementById("productReviewDistribution");
  const productReviewsList = document.getElementById("productReviewsList");
  const productReviewForm = document.getElementById("productReviewForm");
  const productReviewLock = document.getElementById("productReviewLock");
  const productReviewStars = document.getElementById("productReviewStars");
  const productReviewMessage = document.getElementById("productReviewMessage");

  function getRelatedProducts(currentProduct) {
    const visibleProducts = products.filter((item) =>
      String(item.id) !== String(currentProduct.id) && !item.isHidden
    );
    const sameCategory = visibleProducts.filter((item) => item.type === currentProduct.type);
    const preferred = sameCategory.filter((item) =>
      item.audience === currentProduct.audience || item.brand === currentProduct.brand
    );
    const categoryFallback = sameCategory.filter((item) => !preferred.includes(item));
    return preferred.concat(categoryFallback).slice(0, 5);
  }

    function createRelatedProductCard(currentProduct) { return createCatalogProductCard(currentProduct, renderRelatedProducts); }

  function renderRelatedProducts() {
    if (!product || !relatedProductsGrid) return;
    const related = getRelatedProducts(product);
    relatedProductsGrid.replaceChildren(...related.map(createRelatedProductCard));
    relatedProducts.hidden = related.length === 0;
  }
  document.addEventListener("zoosvit-client-view-change", renderRelatedProducts);

  async function renderProductReviews(client) {
    if (!productReviewsList || !productReviewsAverage || !productReviewForm) return;
    if (!product) return;
    productReviewsList.innerHTML = '<p class="empty-admin">Завантаження відгуків...</p>';
    let reviews = [];
    if (!client) {
      productReviewsList.innerHTML = '<p class="product-reviews-empty">Поки немає схвалених відгуків.</p>';
      productReviewForm.hidden = true;
      productReviewLock.hidden = false;
      return;
    }
    const { data, error } = await client
      .from("product_reviews")
      .select("*")
      .eq("product_id", String(product.id))
      .eq("is_approved", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    reviews = data || [];
    productReviewsList.replaceChildren();
    const average = reviews.length
      ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length
      : 0;
    productReviewsAverage.textContent = `⭐ ${average.toFixed(1)}`;
    productReviewsCount.textContent = `${reviews.length} ${reviews.length === 1 ? "відгук" : "відгуків"}`;
    productReviewDistribution.replaceChildren();
    [5, 4, 3, 2, 1].forEach((rating) => {
      const count = reviews.filter((review) => Number(review.rating) === rating).length;
      const row = document.createElement("div");
      row.className = "product-review-distribution-row";
      const label = document.createElement("span");
      label.textContent = `${rating} ★`;
      const track = document.createElement("div");
      track.className = "product-review-distribution-track";
      const fill = document.createElement("span");
      fill.style.width = `${reviews.length ? (count / reviews.length) * 100 : 0}%`;
      track.append(fill);
      const value = document.createElement("small");
      value.textContent = String(count);
      row.append(label, track, value);
      productReviewDistribution.append(row);
    });
    if (!reviews.length) {
      const empty = document.createElement("p");
      empty.className = "product-reviews-empty";
      empty.textContent = "Поки немає схвалених відгуків.";
      productReviewsList.append(empty);
    } else {
      reviews.forEach((review) => {
        const card = document.createElement("article");
        card.className = "product-review-card";
        const avatar = document.createElement("span");
        avatar.className = "product-review-avatar";
        const nameParts = String(review.customer_name || "Покупець").trim().split(/\s+/);
        avatar.textContent = nameParts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
        const heading = document.createElement("div");
        heading.className = "product-review-card-heading";
        const name = document.createElement("strong");
        name.textContent = review.customer_name || "Покупець";
        const rating = document.createElement("span");
        rating.textContent = `⭐ ${Number(review.rating || 0)}`;
        heading.append(name, rating);
        const text = document.createElement("p");
        text.textContent = review.review_text || "";
        const badge = document.createElement("span");
        badge.className = "product-review-verified";
        badge.textContent = "✓ Підтверджена покупка";
        card.append(avatar, heading, text, badge);
        productReviewsList.append(card);
      });
    }

    const { data: canReview, error: canReviewError } = await client.rpc("can_review_product", {
      p_product_id: String(product.id)
    });
    if (canReviewError) throw canReviewError;
    const reviewAllowed = canReview === true;
    productReviewForm.hidden = !reviewAllowed;
    productReviewLock.hidden = reviewAllowed;
    if (!reviewAllowed) return;

    const nameInput = productReviewForm.elements.namedItem("customerName");
    if (nameInput && !nameInput.value) {
      nameInput.value = authState?.profile.full_name || "";
    }

    let selectedRating = 0;
    const ratingButtons = Array.from(productReviewStars?.querySelectorAll("[data-rating]") || []);
    const setRating = (rating) => {
      selectedRating = rating;
      ratingButtons.forEach((button) => {
        const active = Number(button.dataset.rating) <= rating;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    };
    ratingButtons.forEach((button) => {
      button.addEventListener("click", () => setRating(Number(button.dataset.rating)));
    });
    productReviewForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      productReviewMessage.textContent = "";
      productReviewMessage.className = "form-message";
      if (!selectedRating) {
        productReviewMessage.textContent = "Оберіть оцінку від 1 до 5.";
        productReviewMessage.className = "form-message error";
        return;
      }
      if (!client) {
        productReviewMessage.textContent = "Не вдалося надіслати відгук.";
        productReviewMessage.className = "form-message error";
        return;
      }
      const submitButton = productReviewForm.querySelector('[type="submit"]');
      submitButton.disabled = true;
      try {
        const formData = new FormData(productReviewForm);
        const { error } = await client.from("product_reviews").insert([{
          product_id: String(product.id),
          rating: selectedRating,
          customer_name: String(formData.get("customerName") || "").trim(),
          review_text: String(formData.get("reviewText") || "").trim(),
          is_approved: false
        }]);
        if (error) throw error;
        productReviewMessage.textContent = "Дякуємо! Ваш відгук надіслано і з'явиться на сайті після перевірки адміністратором.";
        productReviewMessage.className = "form-message success";
        productReviewForm.reset();
        setRating(0);
      } catch (reviewError) {
        showError(productReviewMessage, reviewError);
      } finally {
        submitButton.disabled = false;
      }
    });
  }

  if (!product) {
    window.location.replace("index.html");
  } else {
    productTitle.textContent = product.title;
    productPrice.textContent = product.price ? `${product.price} грн` : "Ціна уточнюється";
    productDescription.replaceChildren();
    const descriptionLines = (product.description || "").split(/\r?\n/);
    let benefitsList = null;
    descriptionLines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        benefitsList = null;
        return;
      }
      if (trimmed === "Переваги:") {
        const heading = document.createElement("h3");
        heading.className = "product-benefits-title";
        heading.textContent = trimmed;
        productDescription.appendChild(heading);
        benefitsList = document.createElement("ul");
        benefitsList.className = "product-benefits";
        productDescription.appendChild(benefitsList);
        return;
      }
      if (trimmed.startsWith("•")) {
        const item = document.createElement("li");
        item.textContent = trimmed.replace(/^•\s*/, "");
        if (!benefitsList) {
          benefitsList = document.createElement("ul");
          benefitsList.className = "product-benefits";
          productDescription.appendChild(benefitsList);
        }
        benefitsList.appendChild(item);
        return;
      }
      benefitsList = null;
      const paragraph = document.createElement("p");
      paragraph.textContent = trimmed;
      productDescription.appendChild(paragraph);
    });
    productType.textContent = typeNames[product.type] || "";
    productAudience.textContent = audienceNames[product.audience] || "";
    productBrand.textContent = brandNames[product.brand] || "";
    const badge = createProductBadge(product.badge);
    if (badge) productImage.parentElement.appendChild(badge);
    productBuyButton.disabled = false;
    productBuyButton.addEventListener("click", () => addToCart(product));
    productStock.className = `product-stock ${
      product.inStock === true
        ? "in-stock"
        : product.inStock === false
          ? "out-of-stock"
          : "stock-unknown"
    }`;
    productStock.textContent = product.inStock === true
      ? "Є в наявності"
      : product.inStock === false
        ? "Немає в наявності"
        : "Наявність уточнюється";
    if (product.image) {
      productImage.src = product.image;
      productImage.alt = product.title;
      productImage.hidden = false;
      productImageFallback.hidden = true;
    }
    const characteristics = [
      ["Артикул", product.article],
      ["Штрихкод", product.barcode],
      ["Склад", product.composition],
      ["Аналітичний склад", product.analyticalComposition],
      ["Спосіб застосування", product.application],
      ["Форма випуску", product.form],
      ["Смак", product.flavor],
      ["Вага нетто", product.netWeight],
      ["Вид тварини", product.animal],
      ["Вік тварини", product.age],
      ["Розмір породи", product.breed],
      ["Особливі потреби", product.specialNeeds],
      ["Виробник", product.manufacturer],
      ["Країна виробництва", product.country],
      ["Доступність до замовлення", product.availability]
    ];
    characteristics.forEach(([label, value]) => {
      if (!value) return;
      const row = document.createElement("dl");
      row.className = "characteristic";
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = String(value)
        .replace(/^Склад:\s*/i, "")
        .replace(/^Рекомендації щодо застосування:\s*/i, "");
      row.append(term, description);
      characteristicsList.append(row);
    });
    document.title = `${product.title} — ZooSvit`;
    renderRelatedProducts();
  }
  return refreshAuthState().then(async () => {
    renderRelatedProducts();
    const client = await getSupabaseClient();
    await renderProductReviews(client);
  });
  }).catch((error) => {
    console.error("Не вдалося завантажити сторінку товару:", error);
  });
}

const ZOOSVIT_CART_KEY = "zoosvit-cart";
const ZOOSVIT_AUTH_MODE_KEY = "zoosvit-auth-mode";
const ZOOSVIT_LOCAL_ORDERS_KEY = "zoosvit-local-orders";
const ZOOSVIT_PURCHASE_INTENT_KEY = "zoosvit-purchase-intent";
const ZOOSVIT_CREATOR_EMAIL = "maxbook212010@ukr.net";
const ZOOSVIT_DIRECTOR_EMAIL = "22222__@ukr.net";

function isCreatorEmail(email) {
  return String(email || "").trim().toLowerCase() === ZOOSVIT_CREATOR_EMAIL;
}

function isDirectorEmail(email) {
  return String(email || "").trim().toLowerCase() === ZOOSVIT_DIRECTOR_EMAIL;
}

async function cancelOrderInSupabase(orderId) {
  const { data, error } = await supabaseClient
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", orderId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function sendTelegramBotMessage(client, text) {
  const { data: settings, error } = await client
    .from("bot_settings")
    .select("tg_url,chat_id")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!settings?.tg_url || settings.chat_id == null) {
    throw new Error("Налаштування Telegram не знайдено");
  }
  const response = await fetch(settings.tg_url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: settings.chat_id,
      text,
      parse_mode: "HTML"
    })
  });
  if (!response.ok) {
    throw new Error(`Telegram API повернув статус ${response.status}`);
  }
}

async function sendTelegramCancellationNotification(client, order) {
  const text = [
    `❌ ЗАМОВЛЕННЯ №${order.id} СКАСОВАНО КЛІЄНТОМ!`,
    `👤 Клієнт: ${order.customer_name || ""}`,
    `📞 Телефон: ${order.customer_phone || order.phone || ""}`
  ].join("\n");
  await sendTelegramBotMessage(client, text);
}

function confirmOrderCancellation() {
  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.className = "cancel-confirm-modal";
    modal.setAttribute("role", "presentation");
    modal.innerHTML = `
      <div class="cancel-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="cancelConfirmTitle" aria-describedby="cancelConfirmText">
        <div class="cancel-confirm-icon" aria-hidden="true">⚠️</div>
        <h2 id="cancelConfirmTitle">Скасування замовлення</h2>
        <p id="cancelConfirmText">Ви дійсно хочете скасувати це замовлення? Цю дію неможливо буде повернути.</p>
        <div class="cancel-confirm-actions">
          <button type="button" class="cancel-confirm-leave">Залишити замовлення</button>
          <button type="button" class="cancel-confirm-yes">Так, скасувати</button>
        </div>
      </div>`;
    document.body.append(modal);
    const close = (confirmed) => {
      modal.classList.add("closing");
      window.setTimeout(() => {
        modal.remove();
        resolve(confirmed);
      }, 180);
    };
    modal.querySelector(".cancel-confirm-leave").addEventListener("click", () => close(false));
    modal.querySelector(".cancel-confirm-yes").addEventListener("click", () => close(true));
    modal.addEventListener("click", (event) => {
      if (event.target === modal) close(false);
    });
    document.addEventListener("keydown", function handleEscape(event) {
      if (event.key !== "Escape") return;
      document.removeEventListener("keydown", handleEscape);
      close(false);
    });
    modal.querySelector(".cancel-confirm-leave").focus();
  });
}

function normalizeOrderStatus(status) {
  return status === "Скасовано" ? "cancelled" : status;
}

function getStoredCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ZOOSVIT_CART_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(ZOOSVIT_CART_KEY, JSON.stringify(cart));
  updateCartCount();
}

function getPurchaseIntent() {
  try {
    return JSON.parse(sessionStorage.getItem(ZOOSVIT_PURCHASE_INTENT_KEY) || "null");
  } catch {
    return null;
  }
}

function savePurchaseIntent(intent) {
  sessionStorage.setItem(ZOOSVIT_PURCHASE_INTENT_KEY, JSON.stringify(intent));
}

function redirectToRegistration(intent) {
  savePurchaseIntent(intent);
  window.location.href = "account.html?tab=register";
}

function performAddToCart(product) {
  const cart = getStoredCart();
  const item = cart.find((entry) => entry.id === product.id);
  if (item) item.quantity += 1;
  else cart.push({ id: product.id, quantity: 1 });
  saveCart(cart);
  showToast(`${product.title} додано до кошика`);
}

function addToCart(product) {
  performAddToCart(product);
}

function completePurchaseIntent() {
  const intent = getPurchaseIntent();
  if (!intent || !authState?.user) return false;
  sessionStorage.removeItem(ZOOSVIT_PURCHASE_INTENT_KEY);
  if (intent.type === "add") {
    const product = products.find((item) => String(item.id) === String(intent.productId));
    if (product) performAddToCart(product);
  }
  window.location.assign(intent.returnUrl || "checkout.html");
  return true;
}

function showToast(message) {
  let toast = document.getElementById("zoosvitToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "zoosvitToast";
    toast.className = "zoosvit-toast";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 2400);
}

function updateCartCount() {
  const count = getStoredCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  document.querySelectorAll("[data-cart-count]").forEach((element) => {
    element.textContent = String(count);
    element.hidden = count === 0;
  });
}

function loadSupabaseSdk() {
  if (window.supabase?.createClient) return Promise.resolve(window.supabase);
  if (supabaseLoadPromise) return supabaseLoadPromise;
  supabaseLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    script.onload = () => resolve(window.supabase);
    script.onerror = () => reject(new Error("Не вдалося завантажити Supabase CDN"));
    document.head.append(script);
  });
  return supabaseLoadPromise;
}

async function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  if (supabaseClient) return supabaseClient;
  const sdk = await loadSupabaseSdk();
  supabaseClient = sdk.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  });
  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      document.dispatchEvent(new Event("zoosvit-password-recovery"));
    }
    if (event !== "TOKEN_REFRESHED") return;
    window.setTimeout(() => {
      refreshAuthState().catch((error) => {
        console.error("Не вдалося оновити стан авторизації після оновлення токена", error);
      });
    }, 0);
  });
  return supabaseClient;
}

async function fetchProfile(client, user) {
  const { data, error } = await client
    .from("profiles")
    .select("role,full_name,phone,email")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data || {
    role: "user",
    full_name: user.user_metadata?.full_name || "",
    phone: user.user_metadata?.phone || "",
    email: user.email || ""
  };
}

async function refreshAuthState() {
  const client = await getSupabaseClient();
  if (!client) {
    authState = null;
    updateHeaderActions();
    return null;
  }
  const { data: { session }, error } = await client.auth.getSession();
  if (error) throw error;
  if (!session?.user) {
    authState = null;
    updateHeaderActions();
    return null;
  }
  const profile = await fetchProfile(client, session.user);
  const isCreator = isCreatorEmail(session.user.email);
  const isDirector = isDirectorEmail(session.user.email);
  if (profile.role === "banned" && !isCreator && !isDirector) {
    await client.auth.signOut();
    authState = null;
    updateHeaderActions();
    return null;
  }
  authState = {
    session,
    user: session.user,
    profile: {
      ...profile,
      role: isCreator || isDirector
        ? "sysadmin"
        : (["sysadmin", "manager", "banned", "user"].includes(profile.role) ? profile.role : "user")
    }
  };
  updateHeaderActions();
  return authState;
}

function updateHeaderActions() {
  const headerActions = document.querySelector("[data-header-actions]");
  if (!headerActions) return;
  const accountLink = headerActions.querySelector("[data-account-link]");
  let adminLink = headerActions.querySelector("[data-admin-link]");
  let clientViewButton = headerActions.querySelector("[data-client-view-button]");
  if (accountLink) {
    const accountName = authState?.profile.full_name?.trim();
    accountLink.textContent = authState ? (accountName || "Кабінет") : "Кабінет";
  }
  if (authState?.profile.role === "sysadmin" || authState?.profile.role === "manager") {
    if (!adminLink) {
      adminLink = document.createElement("a");
      adminLink.className = "header-action header-admin";
      adminLink.dataset.adminLink = "";
      adminLink.href = "admin.html";
      adminLink.textContent = authState.profile.role === "sysadmin" ? "Панель сисадміна" : "Панель менеджера";
      headerActions.appendChild(adminLink);
    }
  } else if (adminLink) {
    adminLink.remove();
  }
  if (authState?.profile.role === "sysadmin") {
    if (!clientViewButton) {
      clientViewButton = document.createElement("button");
      clientViewButton.type = "button";
      clientViewButton.className = "header-action header-client-view";
      clientViewButton.dataset.clientViewButton = "";
      clientViewButton.addEventListener("click", () => {
        setClientViewMode(!clientViewMode);
      });
      headerActions.appendChild(clientViewButton);
    }
    clientViewButton.classList.toggle("active", clientViewMode);
    clientViewButton.setAttribute("aria-pressed", String(clientViewMode));
    clientViewButton.textContent = clientViewMode
      ? "Вийти з перегляду клієнта"
      : "👁️ Очима клієнта";
  } else {
    clientViewButton?.remove();
  }
}

function setClientViewMode(enabled) {
  clientViewMode = enabled;
  sessionStorage.setItem("zoosvit-client-view-mode", String(enabled));
  document.body?.classList.toggle("client-view-mode", enabled);
  updateHeaderActions();
  document.dispatchEvent(new CustomEvent("zoosvit-client-view-change"));
}

function initHeaderActions() {
  const nav = document.querySelector(".site-header .nav");
  const menu = document.getElementById("menuBtn");
  if (!nav || document.querySelector("[data-header-actions]")) return;
  const actions = document.createElement("div");
  actions.className = "header-actions";
  actions.dataset.headerActions = "";

  const accountLink = document.createElement("a");
  accountLink.className = "header-action";
  accountLink.dataset.accountLink = "";
  accountLink.href = "account.html";
  accountLink.textContent = "Увійти / Зареєструватися";

  const cartLink = document.createElement("a");
  cartLink.className = "header-action header-cart";
  cartLink.href = "checkout.html";
  cartLink.innerHTML = '<span aria-hidden="true">🛒</span><span>Кошик</span><span class="cart-count" data-cart-count hidden>0</span>';

  actions.append(accountLink, cartLink);
  nav.insertBefore(actions, menu || null);
  updateCartCount();
  updateHeaderActions();
}

function initHeaderSearch() {
  const form = document.getElementById("headerSearchForm");
  const input = document.getElementById("headerSearchInput");
  const voiceButton = form?.querySelector("[data-voice-search]");
  if (!form || !input) return;
  const autocomplete = document.createElement("div");
  autocomplete.className = "header-search-autocomplete";
  autocomplete.hidden = true;
  autocomplete.setAttribute("role", "listbox");
  form.appendChild(autocomplete);

  function hideAutocomplete() {
    autocomplete.hidden = true;
  }

  async function renderAutocomplete() {
    const query = input.value.trim().toLocaleLowerCase("uk");
    if (query.length < 2) {
      hideAutocomplete();
      return;
    }
    await loadProductOverrides();
    const matches = products
      .filter((product) =>
        !product.isHidden
        && `${product.title} ${product.description || ""}`.toLocaleLowerCase("uk").includes(query)
      )
      .slice(0, 5);
    autocomplete.replaceChildren();
    if (!matches.length) {
      hideAutocomplete();
      return;
    }
    matches.forEach((product) => {
      const item = document.createElement("a");
      item.className = "search-suggestion";
      item.href = `product.html?id=${encodeURIComponent(product.id)}`;
      item.setAttribute("role", "option");
      if (product.image) {
        const image = document.createElement("img");
        image.className = "search-suggestion-image";
        image.src = product.image;
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        item.appendChild(image);
      } else {
        const image = document.createElement("span");
        image.className = "search-suggestion-image search-suggestion-placeholder";
        image.setAttribute("aria-hidden", "true");
        image.textContent = "Фото";
        item.appendChild(image);
      }
      const info = document.createElement("span");
      info.className = "search-suggestion-info";
      const title = document.createElement("strong");
      title.textContent = product.title;
      const price = document.createElement("span");
      price.textContent = product.price != null ? `${product.price} грн` : "Ціна уточнюється";
      info.append(title, price);
      item.appendChild(info);
      autocomplete.appendChild(item);
    });
    autocomplete.hidden = false;
  }

  input.addEventListener("input", () => {
    renderAutocomplete().catch((error) => {
      console.error("Не вдалося оновити автодоповнення:", error);
      hideAutocomplete();
    });
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideAutocomplete();
  });
  document.addEventListener("click", (event) => {
    if (!form.contains(event.target)) hideAutocomplete();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hideAutocomplete();
    const query = input.value.trim();
    if (!query) {
      input.focus();
      return;
    }
    if (document.getElementById("productGrid")) {
      input.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.location.href = `index.html?search=${encodeURIComponent(query)}`;
    }
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition || !voiceButton) return;
  voiceButton.hidden = false;
  const recognition = new SpeechRecognition();
  recognition.lang = "uk-UA";
  recognition.interimResults = false;
  recognition.continuous = false;
  voiceButton.addEventListener("click", () => {
    try {
      recognition.start();
    } catch (error) {
      console.error("Не вдалося запустити голосовий пошук:", error);
      voiceButton.classList.remove("listening");
    }
  });
  recognition.addEventListener("start", () => {
    voiceButton.classList.add("listening");
    voiceButton.setAttribute("aria-label", "Прослуховування...");
  });
  recognition.addEventListener("result", (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (!transcript) return;
    input.value = transcript;
    form.requestSubmit();
  });
  recognition.addEventListener("end", () => {
    voiceButton.classList.remove("listening");
    voiceButton.setAttribute("aria-label", "Голосовий пошук");
  });
  recognition.addEventListener("error", (event) => {
    console.error("Помилка голосового пошуку:", event.error);
    voiceButton.classList.remove("listening");
    voiceButton.setAttribute("aria-label", "Голосовий пошук");
  });
}

function initCatalogMenu() {
  const toggle = document.querySelector("[data-catalog-toggle]");
  const menu = toggle?.closest("[data-catalog-menu]");
  const dropdown = menu?.querySelector("[data-catalog-dropdown]");
  if (!toggle || !menu || !dropdown) return;
  const close = () => {
    menu.classList.remove("open");
    dropdown.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("open");
    dropdown.hidden = !isOpen;
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}

async function setAuthMode(mode) {
  localStorage.setItem(ZOOSVIT_AUTH_MODE_KEY, mode);
  if (mode === "sysadmin") {
    const client = await getSupabaseClient();
    const { data: { session } } = await client.auth.getSession();
    if (session) {
      await client.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    }
  }
}

async function saveProfile(client, user, profile) {
  const { error } = await client.from("profiles").upsert({
    id: user.id,
    full_name: profile.full_name,
    phone: profile.phone,
    email: user.email || profile.email,
    role: "user"
  }, { onConflict: "id" });
  if (error) throw error;
}

async function signIn(email, password) {
  const client = await getSupabaseClient();
  if (!client) throw new Error("Налаштуйте SUPABASE_URL і SUPABASE_KEY у script.js");
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const profile = await fetchProfile(client, data.user);
  if (profile.role === "banned"
    && !isCreatorEmail(data.user.email)
    && !isDirectorEmail(data.user.email)) {
    await client.auth.signOut();
    throw new Error("Ваш акаунт заблоковано");
  }
  if (profile.role === "sysadmin"
    || isCreatorEmail(data.user.email)
    || isDirectorEmail(data.user.email)) {
    await setAuthMode("sysadmin");
  } else {
    await setAuthMode("session");
  }
  await refreshAuthState();
  return authState;
}

async function signUp(name, surname, phone, email, password) {
  const client = await getSupabaseClient();
  if (!client) throw new Error("Налаштуйте SUPABASE_URL і SUPABASE_KEY у script.js");
  const fullName = `${name} ${surname}`.trim();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, phone } }
  });
  if (error) throw error;
  if (data.user) {
    await saveProfile(client, data.user, { full_name: fullName, phone, email });
    await setAuthMode("session");
    await refreshAuthState();
  }
  return data;
}

async function signOut() {
  const client = await getSupabaseClient();
  if (client) await client.auth.signOut();
  localStorage.setItem(ZOOSVIT_AUTH_MODE_KEY, "session");
  setClientViewMode(false);
  authState = null;
  updateHeaderActions();
  if (document.getElementById("accountPanel")) initAccountPage();
}

function initAccountPage() {
  const accountPage = document.getElementById("accountPage");
  if (!accountPage) return;
  const authPanel = document.getElementById("authPanel");
  const accountPanel = document.getElementById("accountPanel");
  const accountPageTitle = document.getElementById("accountPageTitle");
  const warning = document.getElementById("accountConfigWarning");
  const ownerPanel = document.getElementById("ownerPanel");
  const ownerMessage = document.getElementById("ownerMessage");
  const customerOrdersPanel = document.getElementById("customerOrdersPanel");
  const customerOrdersList = document.getElementById("customerOrdersList");
  const customerOrdersMessage = document.getElementById("customerOrdersMessage");
  const tabs = Array.from(document.querySelectorAll("[data-auth-tab]"));
  const forms = Array.from(document.querySelectorAll("[data-auth-form]"));
  const authTabs = accountPage.querySelector(".auth-tabs");
  const resetPasswordForm = document.getElementById("resetPasswordForm");
  const newPasswordForm = document.getElementById("newPasswordForm");

  function showResetPasswordForm() {
    authTabs.hidden = true;
    forms.forEach((form) => { form.hidden = true; });
    newPasswordForm.hidden = true;
    resetPasswordForm.hidden = false;
  }

  function showNewPasswordForm() {
    authTabs.hidden = true;
    forms.forEach((form) => { form.hidden = true; });
    resetPasswordForm.hidden = true;
    newPasswordForm.hidden = false;
  }

  function setAuthTab(mode) {
    authTabs.hidden = false;
    resetPasswordForm.hidden = true;
    newPasswordForm.hidden = true;
    tabs.forEach((tab) => {
      const isActive = tab.dataset.authTab === mode;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    forms.forEach((form) => {
      form.hidden = form.dataset.authForm !== mode;
    });
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => setAuthTab(tab.dataset.authTab)));
  document.getElementById("forgotPasswordLink")?.addEventListener("click", (event) => {
    event.preventDefault();
    showResetPasswordForm();
  });
  document.addEventListener("zoosvit-password-recovery", showNewPasswordForm);
  const requestedTab = new URLSearchParams(window.location.search).get("tab");
  setAuthTab(requestedTab === "register" ? "register" : "login");
  if (requestedTab === "register") {
    setMessage(document.getElementById("registerMessage"), "Для оформлення покупки увійдіть або швидко зареєструйтеся", "error");
  }

  document.getElementById("loginForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.getElementById("loginMessage");
    setMessage(message, "Вхід...", "pending");
    try {
      if (!validateRealEmailInput(form.email)) {
        setMessage(message, REAL_EMAIL_ERROR, "error");
        return;
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      await signIn(form.email.value.trim(), form.password.value);
      setMessage(message, "Вхід успішний", "success");
      renderAccountPanel();
      completePurchaseIntent();
    } catch (error) {
      showError(message, error);
    }
  });

  resetPasswordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.getElementById("resetPasswordMessage");
    setMessage(message, "Надсилання листа...", "pending");
    try {
      if (!validateRealEmailInput(form.email)) {
        setMessage(message, REAL_EMAIL_ERROR, "error");
        return;
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const client = await getSupabaseClient();
      if (!client) throw new Error("Налаштуйте SUPABASE_URL і SUPABASE_KEY у script.js");
      const { error } = await supabaseClient.auth.resetPasswordForEmail(form.email.value.trim(), {
        redirectTo: "https://github.io"
      });
      if (error) throw error;
      setMessage(message, "Інструкцію для відновлення пароля надіслано на вашу пошту. Перевірте папку Вхідні або Спам.", "success");
    } catch (error) {
      showError(message, error);
    }
  });

  newPasswordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.getElementById("newPasswordMessage");
    setMessage(message, "Збереження пароля...", "pending");
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error("Налаштуйте SUPABASE_URL і SUPABASE_KEY у script.js");
      const { error } = await supabaseClient.auth.updateUser({
        password: form.password.value
      });
      if (error) throw error;
      window.location.replace("account.html");
    } catch (error) {
      showError(message, error);
    }
  });

  document.getElementById("registerForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.getElementById("registerMessage");
    setMessage(message, "Реєстрація...", "pending");
    try {
      if (!validateRealEmailInput(form.email)) {
        setMessage(message, REAL_EMAIL_ERROR, "error");
        return;
      }
      if (!isValidUaPhone(form.phone.value)) {
        setMessage(message, UA_PHONE_ERROR, "error");
        return;
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const data = await signUp(
        form.name.value.trim(),
        form.surname.value.trim(),
        form.phone.value.trim(),
        form.email.value.trim(),
        form.password.value
      );
      setMessage(message, data.session
        ? "Реєстрація успішна"
        : "Реєстрація успішна. Підтвердьте Email за листом.", "success");
      renderAccountPanel();
      if (data.session) completePurchaseIntent();
    } catch (error) {
      showError(message, error);
    }
  });

  document.getElementById("logoutButton")?.addEventListener("click", signOut);

  function setMessage(message, text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
  }

  function formatOrderDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Дата уточнюється"
      : new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function orderStatusName(status) {
    return {
      new: "Нове",
      processing: "В роботі",
      shipped: "Відправлено",
      completed: "Виконано",
      cancelled: "Скасовано",
      "Скасовано": "Скасовано"
    }[status] || "Нове";
  }

  async function loadCustomerOrders(client) {
    if (!authState || !customerOrdersPanel || !customerOrdersList) return;
    customerOrdersPanel.hidden = !["user", "manager"].includes(authState.profile.role);
    if (customerOrdersPanel.hidden) return;
    customerOrdersMessage.textContent = "Завантаження замовлень...";
    customerOrdersList.replaceChildren();
    try {
      const { data, error } = await client
        .from("orders")
        .select("*")
        .eq("customer_email", authState.user.email)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const orders = data || [];
      if (!orders.length) {
        customerOrdersMessage.textContent = "У вас ще немає замовлень.";
        return;
      }
      customerOrdersMessage.textContent = "";
      orders.forEach((order) => {
        const card = document.createElement("article");
        card.className = "order-history-card";
        const header = document.createElement("div");
        header.className = "order-history-header";
        const heading = document.createElement("strong");
        heading.textContent = `Замовлення №${order.id}`;
        const date = document.createElement("span");
        date.className = "order-history-date";
        date.textContent = formatOrderDate(order.created_at);
        const status = document.createElement("span");
        const statusKey = normalizeOrderStatus(order.status) || "new";
        status.className = `order-status order-status-${statusKey}`;
        status.textContent = orderStatusName(order.status);
        header.append(heading, date, status);

        const itemsSection = document.createElement("div");
        itemsSection.className = "order-history-section";
        const itemsTitle = document.createElement("span");
        itemsTitle.className = "order-history-section-title";
        itemsTitle.textContent = "Склад замовлення";
        const itemsList = document.createElement("div");
        itemsList.className = "order-history-items";
        const orderItems = Array.isArray(order.items) ? order.items : [];
        if (orderItems.length) {
          orderItems.forEach((item) => {
            const quantity = Number(item.quantity || 1);
            const price = Number(item.price || 0);
            const row = document.createElement("div");
            row.className = "order-history-item";
            const title = document.createElement("span");
            title.textContent = `${item.title || "Товар"} × ${quantity} шт.`;
            const sum = document.createElement("strong");
            sum.textContent = `${new Intl.NumberFormat("uk-UA").format(quantity * price)} грн`;
            row.append(title, sum);
            itemsList.append(row);
          });
        } else {
          const emptyItems = document.createElement("p");
          emptyItems.textContent = "Склад замовлення уточнюється";
          itemsList.append(emptyItems);
        }
        itemsSection.append(itemsTitle, itemsList);

        const details = document.createElement("div");
        details.className = "order-history-details";
        const delivery = document.createElement("div");
        const deliveryTitle = document.createElement("span");
        deliveryTitle.textContent = "Доставка";
        const deliveryValue = document.createElement("strong");
        deliveryValue.textContent = order.delivery_method === "self-pickup"
          ? "Самовивіз (м. Харків)"
          : `Нова Пошта: ${order.delivery_details?.city || ""}, ${order.delivery_details?.branch || ""}`;
        delivery.append(deliveryTitle, deliveryValue);
        details.append(delivery);
        if (order.comment) {
          const comment = document.createElement("div");
          const commentTitle = document.createElement("span");
          commentTitle.textContent = "Коментар";
          const commentValue = document.createElement("strong");
          commentValue.textContent = order.comment;
          comment.append(commentTitle, commentValue);
          details.append(comment);
        }

        const total = document.createElement("div");
        total.className = "order-history-total";
        const totalTitle = document.createElement("span");
        totalTitle.textContent = "Разом до сплати";
        const totalValue = document.createElement("strong");
        totalValue.textContent = `${new Intl.NumberFormat("uk-UA").format(Number(order.total_price || 0))} грн`;
        total.append(totalTitle, totalValue);

        card.append(header, itemsSection, details, total);
        if (statusKey === "new" && Number(order.total_price || 0) > 0) {
          const paymentHint = document.createElement("div");
          paymentHint.className = "order-history-payment";
          paymentHint.innerHTML = `
            <strong>Оплата на рахунок ФОП</strong>
            <span>IBAN: UA000000000000000000000000000</span>
            <span>Отримувач: ФОП [Вкажіть ПІБ ФОП]</span>`;
          card.append(paymentHint);
        }

        const actions = document.createElement("div");
        actions.className = "order-history-actions";
        const contactMessage = `Доброго дня! Питання щодо замовлення №${order.id} на сайті ZooSvit`;
        const contactLink = document.createElement("a");
        contactLink.className = "order-contact-button";
        contactLink.href = `https://t.me/zoosvit?text=${encodeURIComponent(contactMessage)}`;
        contactLink.target = "_blank";
        contactLink.rel = "noopener";
        contactLink.textContent = "💬 Зв'язатися з адміном";
        actions.append(contactLink);
        if (statusKey === "new") {
          const cancelButton = document.createElement("button");
          cancelButton.type = "button";
          cancelButton.className = "cancel-order-button";
          cancelButton.textContent = "Скасувати замовлення";
          cancelButton.addEventListener("click", async () => {
            const confirmed = await confirmOrderCancellation();
            if (!confirmed) return;
            cancelButton.disabled = true;
            try {
              const cancelled = await cancelOrderInSupabase(order.id);
              if (!cancelled) throw new Error("Не вдалося скасувати замовлення");
              try {
                await sendTelegramCancellationNotification(client, order);
              } catch (notificationError) {
                console.error("Не вдалося відправити повідомлення про скасування в Telegram:", notificationError);
              }
              order.status = "cancelled";
              status.className = "order-status order-status-cancelled";
              status.textContent = "Скасовано";
              cancelButton.remove();
              customerOrdersMessage.textContent = `Замовлення №${order.id} скасовано`;
              customerOrdersMessage.className = "form-message success";
            } catch (cancelError) {
              cancelButton.disabled = false;
              showError(customerOrdersMessage, cancelError);
            }
          });
          actions.append(cancelButton);
        }
        card.append(actions);
        customerOrdersList.append(card);
      });
    } catch (error) {
      showError(customerOrdersMessage, error);
    }
  }

  async function loadOwnerSummary(client) {
    if (!authState || authState.profile.role !== "sysadmin" || clientViewMode || !ownerPanel) return;
    ownerPanel.hidden = false;
    let overridesCount = 0;
    let ordersCount = 0;

    try {
      const { count, error } = await client
        .from("product_overrides")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      overridesCount = count ?? 0;
    } catch (error) {
      console.warn("Не вдалося завантажити кількість product_overrides:", error);
    }

    try {
      const { count, error } = await client
        .from("orders")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      ordersCount = count ?? 0;
    } catch (error) {
      console.warn("Не вдалося завантажити кількість orders:", error);
    }

    document.getElementById("overridesCount").textContent = String(overridesCount);
    document.getElementById("activeOrdersCount").textContent = String(ordersCount);
  }

  async function deleteTestOrders(client) {
    setMessage(ownerMessage, "Пошук тестових замовлень...", "pending");
    try {
      const { data, error } = await client
        .from("orders")
        .select("id,total_price,customer_name,items");
      if (error) throw error;
      const ids = (data || [])
        .filter((order) => (order.total_price !== null && order.total_price !== ""
          && Number(order.total_price) === 0)
          || String(order.customer_name || "").includes("[ТЕСТ РОЗРОБНИКА]")
          || (Array.isArray(order.items) && order.items.some((item) => item.test_marker)))
        .map((order) => order.id);
      if (!ids.length) {
        setMessage(ownerMessage, "Тестових замовлень не знайдено", "success");
        return;
      }
      const { error: deleteError } = await client.from("orders").delete().in("id", ids);
      if (deleteError) throw deleteError;
      setMessage(ownerMessage, `Видалено тестових замовлень: ${ids.length}`, "success");
      await loadOwnerSummary(client);
    } catch (error) {
      showError(ownerMessage, error);
    }
  }

  function renderAccountPanel() {
    const roleBadge = document.getElementById("accountRoleBadge");
    if (!authState) {
      authPanel.hidden = false;
      accountPanel.hidden = true;
      accountPageTitle.textContent = "Увійти або створити акаунт";
      if (roleBadge) {
        roleBadge.hidden = true;
        roleBadge.textContent = "";
        roleBadge.className = "account-role-badge";
      }
      return;
    }
    authPanel.hidden = true;
    accountPanel.hidden = false;
    accountPageTitle.textContent = "Особистий кабінет";
    document.getElementById("accountName").textContent = authState.profile.full_name || "Користувач";
    document.getElementById("accountEmail").textContent = authState.user.email || "";
    document.getElementById("accountPhone").textContent = authState.profile.phone || "";
    if (roleBadge) {
      const isDirector = isDirectorEmail(authState.user.email);
      const isCreator = authState.profile.role === "sysadmin" || isCreatorEmail(authState.user.email);
      const badge = isDirector
        ? { text: "💼 Директор", className: "director-role-badge" }
        : isCreator
          ? { text: "👑 Творець / Головний сисадмін", className: "creator-role-badge" }
          : authState.profile.role === "manager"
            ? { text: "🛡️ Менеджер магазину", className: "manager-role-badge" }
            : null;
      roleBadge.hidden = !badge;
      roleBadge.textContent = badge?.text || "";
      roleBadge.className = badge
        ? `account-role-badge ${badge.className}`
        : "account-role-badge";
    }
    ownerPanel.hidden = authState.profile.role !== "sysadmin" || clientViewMode;
    getSupabaseClient().then((client) => {
      if (!client) return;
      loadCustomerOrders(client);
      loadOwnerSummary(client);
    });
  }

  document.addEventListener("zoosvit-client-view-change", () => {
    ownerPanel.hidden = !authState || authState.profile.role !== "sysadmin" || clientViewMode;
    if (!ownerPanel.hidden) {
      getSupabaseClient().then((client) => {
        if (client) loadOwnerSummary(client);
      });
    }
  });

  getSupabaseClient().then((client) => {
    warning.hidden = Boolean(client);
    if (client) refreshAuthState().then(renderAccountPanel).catch((error) => {
      showError(warning, error);
      warning.hidden = false;
    });
    else renderAccountPanel();
  });

  document.getElementById("deleteTestOrders")?.addEventListener("click", async () => {
    const client = await getSupabaseClient();
    if (client) await deleteTestOrders(client);
  });
}

async function initCheckoutPage() {
  const checkoutPage = document.getElementById("checkoutPage");
  if (!checkoutPage) return;
  try {
    await refreshAuthState();
  } catch (error) {
    console.error("Не вдалося перевірити авторизацію для кошика:", error);
  }
  await loadProductOverrides();
  const itemsContainer = document.getElementById("checkoutItems");
  const empty = document.getElementById("checkoutEmpty");
  const form = document.getElementById("checkoutForm");
  const authGate = document.getElementById("checkoutAuthGate");
  const authGateButton = document.getElementById("checkoutAuthGateButton");
  const totalElement = document.getElementById("checkoutTotal");
  const deliveryDetails = document.getElementById("deliveryDetails");
  const pickupDetails = document.getElementById("selfPickupDetails");
  const developerTestMode = document.getElementById("developerTestMode");
  let createdOrderId = null;
  let createdOrderDetails = null;
  const developerTestToggle = developerTestMode?.querySelector('[name="developerTestMode"]');
  const getField = (name) => form.elements.namedItem(name);
  const cityInput = getField("city");
  const warehouseInput = getField("branch");
  const citySuggestions = document.getElementById("citySuggestions");
  const warehouseSuggestions = document.getElementById("warehouseSuggestions");
  const checkoutError = document.getElementById("checkoutError");
  let selectedCityRef = "";
  let selectedWarehouseRef = "";
  let warehouseOptions = [];
  let citySearchSequence = 0;
  let citySearchTimer = null;
  let warehouseLoadSequence = 0;

  function showCheckoutError(message) {
    checkoutError.textContent = message;
    checkoutError.className = "form-message error";
    checkoutError.hidden = false;
  }

  function clearCheckoutError() {
    checkoutError.hidden = true;
  }

  async function callNovaPoshta(modelName, calledMethod, methodProperties) {
    const response = await fetch("https://api.novaposhta.ua/v2.0/json/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey: NOVA_POSHTA_API_KEY,
        modelName,
        calledMethod,
        methodProperties
      })
    });
    if (!response.ok) throw new Error(`Nova Poshta API: HTTP ${response.status}`);
    const result = await response.json();
    if (!result.success) {
      throw new Error(result.errors?.join(", ") || "Nova Poshta API повернула помилку");
    }
    return result.data || [];
  }

  function renderSuggestions(container, items, onSelect) {
    container.replaceChildren();
    items.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nova-suggestion";
      button.textContent = item.label;
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => onSelect(item));
      container.append(button);
    });
    container.hidden = items.length === 0;
  }

  function resetWarehouseSelection() {
    warehouseLoadSequence += 1;
    selectedWarehouseRef = "";
    warehouseOptions = [];
    warehouseInput.value = "";
    warehouseInput.disabled = false;
    warehouseInput.placeholder = "Пошук за номером або вулицею";
    warehouseSuggestions.hidden = true;
    warehouseSuggestions.replaceChildren();
  }

  function resetCitySelection() {
    selectedCityRef = "";
    resetWarehouseSelection();
  }

  async function loadWarehouses(cityRef) {
    resetWarehouseSelection();
    const sequence = warehouseLoadSequence;
    warehouseInput.disabled = true;
    warehouseInput.placeholder = "Завантаження відділень...";
    try {
      const data = await callNovaPoshta("Address", "getWarehouses", { CityRef: cityRef });
      if (sequence !== warehouseLoadSequence) return;
      warehouseOptions = data.filter((warehouse) => warehouse?.Ref);
      warehouseInput.disabled = false;
      warehouseInput.placeholder = "Пошук за номером або вулицею";
      if (!warehouseOptions.length) {
        renderSuggestions(warehouseSuggestions, [{
          label: "Для цього міста не знайдено відділень або поштоматів",
          disabled: true
        }], () => {});
      }
    } catch (error) {
      if (sequence !== warehouseLoadSequence) return;
      warehouseInput.disabled = false;
      warehouseInput.placeholder = "Пошук за номером або вулицею";
      console.error("Не вдалося завантажити відділення Нової Пошти:", error);
      showCheckoutError("Не вдалося завантажити відділення Нової Пошти. Спробуйте пізніше.");
    }
  }

  function filterWarehouses(query) {
    const normalizedQuery = query.trim().toLocaleLowerCase("uk-UA");
    const filtered = warehouseOptions
      .filter((warehouse) => {
        const searchable = [
          warehouse.Number,
          warehouse.Description,
          warehouse.ShortAddress,
          warehouse.Address
        ].filter(Boolean).join(" ").toLocaleLowerCase("uk-UA");
        return !normalizedQuery || searchable.includes(normalizedQuery);
      })
      .slice(0, 30)
      .map((warehouse) => ({
        label: warehouse.Description || warehouse.ShortAddress || `Відділення №${warehouse.Number}`,
        warehouse
      }));
    renderSuggestions(warehouseSuggestions, filtered, ({ warehouse }) => {
      selectedWarehouseRef = warehouse.Ref;
      warehouseInput.value = warehouse.Description || warehouse.ShortAddress || `Відділення №${warehouse.Number}`;
      warehouseSuggestions.hidden = true;
      clearCheckoutError();
    });
  }

  cityInput.addEventListener("input", () => {
    resetCitySelection();
    clearCheckoutError();
    citySuggestions.hidden = true;
    const query = cityInput.value.trim();
    clearTimeout(citySearchTimer);
    const sequence = ++citySearchSequence;
    if (query.length < 2) {
      citySuggestions.replaceChildren();
      return;
    }
    citySearchTimer = setTimeout(async () => {
      try {
        const data = await callNovaPoshta("Address", "searchSettlements", {
          CityName: query,
          Limit: "15"
        });
        if (sequence !== citySearchSequence) return;
        const settlements = data[0]?.Addresses || [];
        renderSuggestions(citySuggestions, settlements.map((settlement) => ({
          label: settlement.Present,
          settlement
        })), ({ settlement }) => {
          selectedCityRef = settlement.DeliveryCity;
          cityInput.value = settlement.Present;
          citySuggestions.hidden = true;
          clearCheckoutError();
          if (selectedCityRef) loadWarehouses(selectedCityRef);
        });
      } catch (error) {
        if (sequence !== citySearchSequence) return;
        console.error("Не вдалося знайти місто Нової Пошти:", error);
        citySuggestions.replaceChildren();
        citySuggestions.hidden = true;
        showCheckoutError("Не вдалося завантажити список міст Нової Пошти. Спробуйте пізніше.");
      }
    }, 350);
  });

  cityInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") citySuggestions.hidden = true;
  });

  warehouseInput.addEventListener("focus", () => {
    if (selectedCityRef) filterWarehouses(warehouseInput.value);
  });
  warehouseInput.addEventListener("input", () => {
    selectedWarehouseRef = "";
    clearCheckoutError();
    if (selectedCityRef) filterWarehouses(warehouseInput.value);
  });
  warehouseInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") warehouseSuggestions.hidden = true;
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".nova-address-field")) {
      citySuggestions.hidden = true;
      warehouseSuggestions.hidden = true;
    }
  });

  authGateButton?.addEventListener("click", () => {
    redirectToRegistration({
      type: "checkout",
      returnUrl: "checkout.html"
    });
  });

  function updateDeveloperTestModeVisibility() {
    if (!developerTestMode) return;
    const isVisible = authState?.profile.role === "sysadmin" && !clientViewMode;
    developerTestMode.hidden = !isVisible;
    if (!isVisible && developerTestToggle) developerTestToggle.checked = false;
  }

  function renderCart() {
    const cart = getStoredCart();
    const items = cart.map((entry) => ({
      ...entry,
      product: products.find((product) => product.id === entry.id)
    })).filter((entry) => entry.product);
    empty.hidden = items.length > 0;
    const hasItems = items.length > 0;
    form.hidden = !hasItems || !authState?.user;
    authGate.hidden = !hasItems || Boolean(authState?.user);
    itemsContainer.replaceChildren();
    items.forEach(({ product, quantity }) => {
      const row = document.createElement("article");
      row.className = "checkout-item";
      row.innerHTML = `
        <div class="checkout-item-media">
          ${product.image ? `<img src="${product.image}" alt="" loading="lazy" decoding="async">` : '<div class="checkout-item-placeholder" aria-hidden="true">Фото</div>'}
        </div>
        <div class="checkout-item-info">
          <strong>${product.title}</strong>
          <span>${product.price == null ? "Ціна уточнюється" : `${product.price} грн`}</span>
        </div>
        <div class="quantity-control">
          <button type="button" data-minus aria-label="Зменшити кількість">−</button>
          <span>${quantity}</span>
          <button type="button" data-plus aria-label="Збільшити кількість">+</button>
        </div>
        <button class="remove-item" type="button" data-remove>Видалити</button>`;
      row.querySelector("[data-minus]").addEventListener("click", () => changeQuantity(product.id, -1));
      row.querySelector("[data-plus]").addEventListener("click", () => changeQuantity(product.id, 1));
      row.querySelector("[data-remove]").addEventListener("click", () => removeItem(product.id));
      itemsContainer.append(row);
    });
    const total = developerTestToggle?.checked
      ? 0
      : items.reduce((sum, item) => sum + (Number(item.product.price) || 0) * item.quantity, 0);
    totalElement.textContent = `${new Intl.NumberFormat("uk-UA").format(total)} грн`;
  }

  function changeQuantity(id, delta) {
    const cart = getStoredCart();
    const item = cart.find((entry) => entry.id === id);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
      saveCart(cart.filter((entry) => entry.id !== id));
    } else {
      saveCart(cart);
    }
    renderCart();
  }

  function removeItem(id) {
    saveCart(getStoredCart().filter((entry) => entry.id !== id));
    renderCart();
  }

  function updateDelivery() {
    const method = getField("deliveryMethod").value;
    deliveryDetails.hidden = method !== "nova-posta";
    pickupDetails.hidden = method !== "self-pickup";
    deliveryDetails.querySelectorAll("input").forEach((input) => {
      input.required = method === "nova-posta";
    });
  }

  function escapeTelegramHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildOrderTelegramMessage(order) {
    const deliveryNames = {
      "nova-posta": "Нова Пошта",
      "self-pickup": "Самовивіз (м. Харків)"
    };
    const deliveryInfo = order.delivery_method === "self-pickup"
      ? deliveryNames[order.delivery_method]
      : `${deliveryNames[order.delivery_method]} — ${order.delivery_details.city}, ${order.delivery_details.branch}`;
    const productLines = order.items.map((item) => {
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);
      return `• ${escapeTelegramHtml(item.title)} — ${quantity} × ${price} грн = ${quantity * price} грн`;
    }).join("\n");
    return [
      "🐾 <b>Нове замовлення ZooSvit!</b>",
      `👤 <b>Клієнт:</b> ${escapeTelegramHtml(order.customer_name)}`,
      `📞 <b>Телефон:</b> ${escapeTelegramHtml(order.customer_phone)}`,
      `🚚 <b>Доставка:</b> ${escapeTelegramHtml(deliveryInfo)}`,
      `💳 <b>Оплата:</b> ${escapeTelegramHtml(order.payment_method)}`,
      "🛒 <b>Товари:</b>",
      productLines,
      `💰 <b>Сума до сплати:</b> ${Number(order.total_price || 0)} грн`
    ].join("\n");
  }

  async function sendTelegramOrderNotification(client, order) {
    await sendTelegramBotMessage(client, buildOrderTelegramMessage(order));
  }

  getField("deliveryMethod").forEach((radio) => radio.addEventListener("change", updateDelivery));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!authState?.user) {
      form.hidden = true;
      authGate.hidden = false;
      return;
    }
    const phone = getField("phone").value;
    const checkoutError = document.getElementById("checkoutError");
    if (!isValidUaPhone(phone)) {
      checkoutError.textContent = UA_PHONE_ERROR;
      checkoutError.className = "form-message error";
      checkoutError.hidden = false;
      return;
    }
    if (getField("deliveryMethod").value === "nova-posta") {
      const city = getField("city").value.trim();
      const branch = getField("branch").value.trim();
      if (!selectedCityRef || !city) {
        showCheckoutError("Оберіть реальне місто або село зі списку Нової Пошти");
        return;
      }
      if (!selectedWarehouseRef || !branch) {
        showCheckoutError("Оберіть існуюче відділення або поштомат Нової Пошти зі списку");
        return;
      }
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const cart = getStoredCart();
    const testMode = Boolean(developerTestToggle?.checked);
    const items = cart.map((entry) => {
      const product = products.find((item) => item.id === entry.id);
      return product ? {
        id: product.id,
        title: product.title,
        price: product.price,
        quantity: entry.quantity,
        ...(testMode ? { test_marker: "[ТЕСТ РОЗРОБНИКА]" } : {})
      } : null;
    }).filter(Boolean);
    if (!items.length) return;
    const order = {
      customer_name: `${getField("customerName").value.trim()} ${getField("customerSurname").value.trim()}`.trim(),
      customer_phone: phone.trim(),
      customer_email: authState?.user.email || "",
      items,
      total_price: testMode ? 0 : items.reduce((sum, item) => sum + (Number(item.price) || 0) * item.quantity, 0),
      delivery_method: getField("deliveryMethod").value,
      delivery_details: getField("deliveryMethod").value === "self-pickup"
        ? { location: "Самовивіз (м. Харків)" }
        : {
            city: getField("city").value.trim(),
            branch: getField("branch").value.trim(),
            city_ref: selectedCityRef,
            branch_ref: selectedWarehouseRef
          },
      comment: getField("comment").value.trim(),
      payment_method: "Оплата на рахунок ФОП (IBAN)",
      status: "new"
    };
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error("Налаштуйте Supabase, щоб зберегти замовлення");
      const { data, error } = await client
        .from("orders")
        .insert([order])
        .select("id")
        .single();
      if (error) throw error;
      try {
        await sendTelegramOrderNotification(client, order);
      } catch (notificationError) {
        console.error("Не вдалося відправити сповіщення в Telegram:", notificationError);
      }
      saveCart([]);
      renderCart();
      const orderNumber = data?.id || "";
      createdOrderId = orderNumber;
      createdOrderDetails = { ...order, id: orderNumber };
      document.getElementById("checkoutSuccessTitle").textContent = `Замовлення №${orderNumber} прийнято! Оплата на рахунок ФОП`;
      document.getElementById("paymentTotal").textContent = `${new Intl.NumberFormat("uk-UA").format(order.total_price)} грн`;
      document.getElementById("paymentPurpose").textContent = `Оплата за зоотовари, замовлення №${orderNumber}`;
      document.getElementById("checkoutSuccess").hidden = false;
      form.hidden = true;
    } catch (error) {
      showError(checkoutError, error);
      checkoutError.hidden = false;
    }
  });

  document.getElementById("copyIbanButton")?.addEventListener("click", async () => {
    const iban = document.getElementById("paymentIban").textContent;
    const button = document.getElementById("copyIbanButton");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(iban);
      } else {
        const temporary = document.createElement("textarea");
        temporary.value = iban;
        temporary.setAttribute("readonly", "");
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";
        document.body.append(temporary);
        temporary.select();
        const copied = document.execCommand("copy");
        temporary.remove();
        if (!copied) throw new Error("Clipboard API недоступна");
      }
      button.textContent = "Скопійовано!";
      window.setTimeout(() => { button.textContent = "📋 Скопіювати IBAN"; }, 1600);
    } catch (error) {
      console.error("Не вдалося скопіювати IBAN:", error);
      button.textContent = "Не вдалося скопіювати";
      window.setTimeout(() => { button.textContent = "📋 Скопіювати IBAN"; }, 1600);
    }
  });

  document.getElementById("cancelCheckoutOrder")?.addEventListener("click", async () => {
    if (!createdOrderId) return;
    const confirmed = await confirmOrderCancellation();
    if (!confirmed) return;
    const button = document.getElementById("cancelCheckoutOrder");
    const message = document.getElementById("checkoutCancellationMessage");
    button.disabled = true;
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error("Налаштуйте Supabase, щоб скасувати замовлення");
      const cancelled = await cancelOrderInSupabase(createdOrderId);
      if (!cancelled) throw new Error("Не вдалося скасувати замовлення");
      try {
        await sendTelegramCancellationNotification(client, createdOrderDetails);
      } catch (notificationError) {
        console.error("Не вдалося відправити повідомлення про скасування в Telegram:", notificationError);
      }
      message.textContent = `Замовлення №${createdOrderId} скасовано`;
      message.className = "form-message success";
      button.hidden = true;
    } catch (cancelError) {
      button.disabled = false;
      showError(message, cancelError);
    }
  });

  getSupabaseClient().then(() => refreshAuthState()).then(() => {
    if (!authState) return;
    updateDeveloperTestModeVisibility();
    getField("customerName").value = authState.profile.full_name || "";
    setPhoneInputValue(getField("phone"), authState.profile.phone || "");
  }).catch(() => {});
  developerTestToggle?.addEventListener("change", renderCart);
  document.addEventListener("zoosvit-client-view-change", updateDeveloperTestModeVisibility);
  updateDelivery();
  renderCart();
}

async function initAdminPage() {
  const adminPage = document.getElementById("adminPage");
  if (!adminPage) return;
  const list = document.getElementById("adminOrdersList");
  const analytics = document.getElementById("adminAnalytics");
  const users = document.getElementById("adminUsers");
  const changedProducts = document.getElementById("adminChangedProducts");
  const reviews = document.getElementById("adminReviews");
  const downloadCsvButton = document.getElementById("downloadOrdersCsv");
  const errorBox = document.getElementById("adminError");
  const tabs = Array.from(document.querySelectorAll("[data-admin-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-admin-panel]"));
  const client = await getSupabaseClient();
  await refreshAuthState();
  await loadProductOverrides();
  const role = authState?.profile.role;
  if (role !== "sysadmin" && role !== "manager") {
    window.location.replace("account.html");
    return;
  }
  if (role === "manager") {
    document.querySelectorAll("[data-sysadmin-only]").forEach((button) => {
      button.hidden = true;
    });
  }
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.toggle("active", item === tab));
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.adminPanel !== tab.dataset.adminTab;
    });
  }));
  let orders = [];
  try {
    if (client) {
      const { data, error } = await client.from("orders").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      orders = data || [];
    } else {
      orders = JSON.parse(localStorage.getItem(ZOOSVIT_LOCAL_ORDERS_KEY) || "[]");
    }
  } catch (error) {
    showError(errorBox, error);
    errorBox.hidden = false;
    return;
  }

  function isTestOrder(order) {
    return Boolean(order.is_test || order.test_marker || (Array.isArray(order.items) && order.items.some((item) => item.test_marker)));
  }

  function orderStatusName(status) {
    return {
      new: "Нове",
      processing: "В обробці",
      shipped: "Відправлено",
      completed: "Виконано",
      cancelled: "Скасовано",
      "Скасовано": "Скасовано"
    }[status] || "Нове";
  }

  function downloadOrdersCsv() {
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const formatDate = (value) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("uk-UA");
    };
    const formatDelivery = (order) => {
      if (order.delivery_method !== "nova-posta" || !order.delivery_details) {
        return order.delivery_method || "";
      }
      const details = order.delivery_details;
      return `Нова Пошта — ${details.city || ""}, ${details.branch || ""}`;
    };
    const rows = [
      ["Дата", "Клієнт", "Телефон", "Доставка", "Оплата", "Сума", "Статус"],
      ...orders.map((order) => [
        formatDate(order.created_at),
        order.customer_name || "",
        order.customer_phone || order.phone || "",
        formatDelivery(order),
        order.payment_method || "",
        Number(order.total_price || 0),
        orderStatusName(order.status)
      ])
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `zoosvit-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  downloadCsvButton?.addEventListener("click", downloadOrdersCsv);

  function renderAnalytics() {
    const completed = orders.filter((order) => order.status === "completed" && !isTestOrder(order));
    const now = new Date();
    const todayRevenue = completed
      .filter((order) => {
        const date = new Date(order.created_at);
        return date.getFullYear() === now.getFullYear()
          && date.getMonth() === now.getMonth()
          && date.getDate() === now.getDate();
      })
      .reduce((sum, order) => sum + Number(order.total_price || 0), 0);
    const monthRevenue = completed
      .filter((order) => {
        const date = new Date(order.created_at);
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      })
      .reduce((sum, order) => sum + Number(order.total_price || 0), 0);
    const productCounts = new Map();
    completed.forEach((order) => {
      (Array.isArray(order.items) ? order.items : []).forEach((item) => {
        const key = item.id || item.title;
        const current = productCounts.get(key) || { title: item.title || "Товар", quantity: 0 };
        current.quantity += Number(item.quantity || 0);
        productCounts.set(key, current);
      });
    });
    const topProducts = Array.from(productCounts.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 3);
    const formatMoney = (value) => `${new Intl.NumberFormat("uk-UA").format(value)} грн`;
    analytics.innerHTML = `
      <div class="analytics-grid">
        <article class="analytics-card"><span>Виручка за сьогодні</span><strong>${formatMoney(todayRevenue)}</strong></article>
        <article class="analytics-card"><span>Виручка за поточний місяць</span><strong>${formatMoney(monthRevenue)}</strong></article>
        <article class="analytics-card"><span>Виконані замовлення</span><strong>${completed.length}</strong></article>
        <article class="analytics-card analytics-top"><span>Топ-3 товари</span><ol>${topProducts.length
          ? topProducts.map((item) => `<li>${item.title} — ${item.quantity} шт.</li>`).join("")
          : "<li>Поки немає продажів</li>"}</ol></article>
      </div>`;
  }

  async function renderUsers() {
    if (role !== "sysadmin") return;
    users.innerHTML = '<p class="empty-admin">Завантаження користувачів...</p>';
    try {
      const { data, error } = await client.from("profiles").select("id,full_name,email,phone,role").order("full_name");
      if (error) throw error;
      users.replaceChildren();
      (data || []).forEach((profile) => {
        const card = document.createElement("article");
        card.className = "admin-user";
        const isCreator = isCreatorEmail(profile.email);
        const isDirector = isDirectorEmail(profile.email);
        card.innerHTML = `
          <div><strong>${profile.full_name || profile.email || "Користувач"}</strong><span>${profile.email || ""} · ${profile.phone || ""}</span></div>
          ${isDirector
            ? '<div><strong class="director-role-badge">💼 Директор</strong></div>'
            : isCreator
              ? '<div><strong class="creator-role-badge">👑 Творець / Головний сисадмін</strong></div>'
              : ""}`;
        users.append(card);
      });
      if (!data?.length) users.innerHTML = '<p class="empty-admin">Користувачів немає.</p>';
    } catch (fetchError) {
      showError(errorBox, fetchError);
      errorBox.hidden = false;
    }
  }

  async function renderChangedProducts() {
    if (role !== "sysadmin" || !client || !changedProducts) return;
    changedProducts.innerHTML = '<p class="empty-admin">Завантаження змінених товарів...</p>';
    try {
      const { data, error } = await client
        .from("product_overrides")
        .select("*")
        .order("product_id");
      if (error) throw error;
      const overrides = (data || []).filter((override) =>
        override.custom_price != null || override.in_stock != null || override.badge);
      changedProducts.replaceChildren();
      const heading = document.createElement("h2");
      heading.className = "admin-section-title";
      heading.textContent = "Керування правками";
      changedProducts.append(heading);
      if (!overrides.length) {
        const empty = document.createElement("p");
        empty.className = "empty-admin";
        empty.textContent = "Змінених товарів немає.";
        changedProducts.append(empty);
        return;
      }
      overrides.forEach((override) => {
        const product = products.find((item) => String(item.id) === String(override.product_id));
        const card = document.createElement("article");
        card.className = "admin-change-card";
        const title = document.createElement("strong");
        title.textContent = product?.title || `Товар #${override.product_id}`;
        const details = document.createElement("div");
        details.className = "admin-change-details";
        const price = document.createElement("span");
        price.textContent = override.custom_price != null
          ? `Нова ціна: ${Number(override.custom_price)} грн`
          : "Ціна стандартна";
        const stock = document.createElement("span");
        stock.textContent = override.in_stock != null
          ? `Наявність: ${override.in_stock ? "Є" : "Немає"}`
          : "Наявність стандартна";
        const badge = document.createElement("span");
        badge.textContent = override.badge
          ? `Бейдж: ${({ sale: "Акція", hit: "Хіт", new: "Новинка" })[override.badge] || override.badge}`
          : "Бейдж стандартний";
        details.append(price, stock, badge);
        const resetButton = document.createElement("button");
        resetButton.type = "button";
        resetButton.className = "button button-outline";
        resetButton.textContent = "Скинути зміни";
        resetButton.addEventListener("click", async () => {
          resetButton.disabled = true;
          try {
            const { error } = await client
              .from("product_overrides")
              .delete()
              .eq("product_id", String(override.product_id));
            if (error) throw error;
            productOverrides.delete(String(override.product_id));
            if (product) {
              product.price = product.defaultPrice !== undefined ? product.defaultPrice : product.price;
              product.inStock = product.defaultInStock !== undefined ? product.defaultInStock : product.inStock;
              product.isHidden = false;
              product.badge = null;
              product.isPinned = false;
            }
            await renderChangedProducts();
          } catch (resetError) {
            resetButton.disabled = false;
            showError(errorBox, resetError);
            errorBox.hidden = false;
          }
        });
        card.append(title, details, resetButton);
        changedProducts.append(card);
      });
    } catch (fetchError) {
      showError(errorBox, fetchError);
      errorBox.hidden = false;
    }
  }


  async function renderReviews() {
    if (role !== "sysadmin" || !client || !reviews) return;
    reviews.innerHTML = '<p class="empty-admin">Завантаження відгуків...</p>';
    try {
      const { data, error } = await client
        .from("product_reviews")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      reviews.replaceChildren();
      const heading = document.createElement("h2");
      heading.className = "admin-section-title";
      heading.textContent = "Відгуки";
      reviews.append(heading);
      const listElement = document.createElement("div");
      listElement.className = "admin-review-list";
      if (!data?.length) {
        const empty = document.createElement("p");
        empty.className = "empty-admin";
        empty.textContent = "Відгуків немає.";
        listElement.append(empty);
      }
      (data || []).forEach((review) => {
        const card = document.createElement("article");
        card.className = "admin-review-card";
        const productRecord = products.find((item) => String(item.id) === String(review.product_id));
        const info = document.createElement("div");
        info.className = "admin-review-info";
        const title = document.createElement("strong");
        title.textContent = productRecord?.title || `Товар #${review.product_id}`;
        const meta = document.createElement("span");
        meta.textContent = `${review.customer_name || "Покупець"} · ⭐ ${Number(review.rating || 0)} · ${review.is_approved ? "Схвалено" : "Новий"}`;
        const text = document.createElement("p");
        text.textContent = review.review_text || "";
        info.append(title, meta, text);
        const actions = document.createElement("div");
        actions.className = "admin-review-actions";
        const approveButton = document.createElement("button");
        approveButton.type = "button";
        approveButton.className = "button button-green";
        approveButton.textContent = review.is_approved ? "✅ Схвалено" : "✅ Схвалити";
        approveButton.disabled = review.is_approved;
        approveButton.addEventListener("click", async () => {
          approveButton.disabled = true;
          try {
            const { error: updateError } = await client
              .from("product_reviews")
              .update({ is_approved: true })
              .eq("id", review.id);
            if (updateError) throw updateError;
            await renderReviews();
          } catch (updateError) {
            approveButton.disabled = false;
            showError(errorBox, updateError);
            errorBox.hidden = false;
          }
        });
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "button button-outline";
        deleteButton.textContent = "🗑️ Видалити";
        deleteButton.addEventListener("click", async () => {
          deleteButton.disabled = true;
          try {
            const { error: deleteError } = await client
              .from("product_reviews")
              .delete()
              .eq("id", review.id);
            if (deleteError) throw deleteError;
            await renderReviews();
          } catch (deleteError) {
            deleteButton.disabled = false;
            showError(errorBox, deleteError);
            errorBox.hidden = false;
          }
        });
        actions.append(approveButton, deleteButton);
        card.append(info, actions);
        listElement.append(card);
      });
      reviews.append(listElement);
    } catch (fetchError) {
      showError(errorBox, fetchError);
      errorBox.hidden = false;
    }
  }

  async function updateStatus(id, status) {
    try {
      if (client) {
        const { error } = await client.from("orders").update({ status }).eq("id", id);
        if (error) throw error;
      } else {
        const localOrders = JSON.parse(localStorage.getItem(ZOOSVIT_LOCAL_ORDERS_KEY) || "[]");
        const order = localOrders.find((item) => item.id === id);
        if (order) order.status = status;
        localStorage.setItem(ZOOSVIT_LOCAL_ORDERS_KEY, JSON.stringify(localOrders));
      }
      const order = orders.find((item) => item.id === id);
      if (order) order.status = status;
      render();
      if (role === "sysadmin") renderAnalytics();
    } catch (error) {
      showError(errorBox, error);
      errorBox.hidden = false;
    }
  }

  function render() {
    list.replaceChildren();
    if (!orders.length) {
      list.innerHTML = '<p class="empty-admin">Замовлень пока немає.</p>';
      return;
    }
    orders.forEach((order) => {
      const card = document.createElement("article");
      card.className = "admin-order";
      const items = Array.isArray(order.items) ? order.items : [];
      const testMarker = isTestOrder(order) ? '<span class="test-order-marker">[ТЕСТ РОЗРОБНИКА]</span>' : "";
      const statusKey = normalizeOrderStatus(order.status) || "new";
      card.innerHTML = `
        <div><strong>Замовлення #${order.id}</strong><span>${order.customer_name || ""} · ${order.phone || ""}</span></div>
        <div><span>${items.map((item) => `${item.title} × ${item.quantity}`).join(", ")}</span>${testMarker}</div>
        <div><strong>${Number(order.total_price || 0)} грн</strong><span>${order.delivery_method || ""} · ${order.payment_method || ""}</span></div>
        <label>Статус
          <select data-status>
            <option value="new">Нове</option>
            <option value="processing">В обробці</option>
            <option value="shipped">Відправлено</option>
            <option value="completed">Виконано</option>
            <option value="cancelled">Скасовано</option>
          </select>
          <span class="admin-status-badge admin-status-${statusKey}" data-status-badge>${orderStatusName(order.status)}</span>
        </label>`;
      const select = card.querySelector("[data-status]");
      select.value = statusKey === "cancelled" ? "cancelled" : order.status || "new";
      select.addEventListener("change", () => updateStatus(order.id, select.value));
      list.append(card);
    });
  }
  render();
  if (role === "sysadmin") {
    renderAnalytics();
    renderUsers();
    renderChangedProducts();
    renderReviews();
  }
}

function initMobileBottomBar() {
  if (document.getElementById("mobileBottomBar")) return;
  const bottomBar = document.createElement("nav");
  bottomBar.id = "mobileBottomBar";
  bottomBar.className = "mobile-bottom-bar";
  bottomBar.setAttribute("aria-label", "Мобільна навігація");
  bottomBar.innerHTML = `
    <a href="index.html" data-mobile-home>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.8 12 3l9 7.8v9.7a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20.5z"/><path d="M9 21v-7h6v7"/></svg>
      <span>Головна</span>
    </a>
    <a href="index.html#catalog" data-mobile-catalog>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      <span>Каталог</span>
    </a>
    <a href="checkout.html" data-mobile-cart>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 1.9-1.4L21 8H6"/></svg>
      <span>Кошик</span>
      <span class="mobile-bottom-cart-count" data-cart-count hidden>0</span>
    </a>
    <a href="account.html" data-mobile-account>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
      <span>Кабінет</span>
    </a>`;
  document.body.append(bottomBar);
  const path = window.location.pathname.toLowerCase();
  const isHome = path.endsWith("/index.html") || path.endsWith("/");
  const isCheckout = path.endsWith("/checkout.html");
  const isAccount = path.endsWith("/account.html");
  const activeLink = isCheckout
    ? bottomBar.querySelector("[data-mobile-cart]")
    : isAccount
      ? bottomBar.querySelector("[data-mobile-account]")
      : isHome
        ? bottomBar.querySelector("[data-mobile-home]")
        : null;
  activeLink?.setAttribute("aria-current", "page");
  const catalogLink = bottomBar.querySelector("[data-mobile-catalog]");
  catalogLink?.addEventListener("click", (event) => {
    if (!isHome) return;
    event.preventDefault();
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function initZooSvitShop() {
  initMobileBottomBar();
  initPhoneMasks();
  initEmailNormalization();
  initHeaderActions();
  initHeaderSearch();
  initCatalogMenu();
  updateCartCount();
  initAccountPage();
  initCheckoutPage();
  initAdminPage();
  initBackToTop();
  document.addEventListener("click", (event) => {
    const checkoutLink = event.target.closest('a[href="checkout.html"]');
    if (!checkoutLink || window.location.pathname.endsWith("checkout.html")) return;
    event.preventDefault();
    window.location.href = "checkout.html";
  });
  getSupabaseClient().then((client) => {
    if (client) refreshAuthState().catch(() => {});
  });
}

function initBackToTop() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "back-to-top";
  button.textContent = "↑ Нагору";
  button.setAttribute("aria-label", "Прокрутити нагору");
  button.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.body.appendChild(button);
  const updateVisibility = () => {
    button.classList.toggle("visible", window.scrollY > 400);
  };
  window.addEventListener("scroll", updateVisibility, { passive: true });
  updateVisibility();
}

initZooSvitShop();
