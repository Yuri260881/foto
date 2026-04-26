const STORAGE_KEY = "fotosmile_orders_v1";
const SBP_PHONE = "+7 999 000-00-00";

const statusLabels = {
  new: "Новые",
  work: "В работе",
  payment: "Ожидают оплаты",
  ready: "Готовы",
  canceled: "Отменены"
};

const statusPushText = {
  new: "Заказ проверяется",
  work: "Заказ взят в работу",
  payment: `Ожидание оплаты. Номер СБП: ${SBP_PHONE}`,
  ready: "Заказ готов",
  canceled: "Заказ отменен"
};

const $ = (id) => document.getElementById(id);

const els = {
  clientApp: $("clientApp"),
  managerApp: $("managerApp"),
  openManagerBtn: $("openManagerBtn"),
  backClientBtn: $("backClientBtn"),
  orderForm: $("orderForm"),
  service: $("service"),
  printFields: $("printFields"),
  photoFields: $("photoFields"),
  photoScenario: $("photoScenario"),
  photoUploadWrap: $("photoUploadWrap"),
  colorMode: $("colorMode"),
  pages: $("pages"),
  copies: $("copies"),
  lamination: $("lamination"),
  photoBlocks: $("photoBlocks"),
  retouch: $("retouch"),
  totalPrice: $("totalPrice"),
  myOrders: $("myOrders"),
  kanban: $("kanban"),
  managerBranch: $("managerBranch"),
  timeNotice: $("timeNotice")
};

function loadOrders() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

function rub(value) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function getFileName(inputId) {
  const file = $(inputId)?.files?.[0];
  return file ? file.name : "";
}

function calculatePrice() {
  if (els.service.value === "print") {
    const colorPrice = els.colorMode.value === "bw" ? 20 : 60;
    const laminationPrice = els.lamination.checked ? 100 : 0;
    const pages = Number(els.pages.value || 1);
    const copies = Number(els.copies.value || 1);
    return (colorPrice + laminationPrice) * pages * copies;
  }

  const blocks = Number(els.photoBlocks.value);
  const blockPrice = blocks === 1 ? 500 : 750;
  return blockPrice + (els.retouch.checked ? 200 : 0);
}

function updateServiceFields() {
  const isPrint = els.service.value === "print";
  els.printFields.hidden = !isPrint;
  els.photoFields.hidden = isPrint;
  calculateAndRender();
}

function updatePhotoScenario() {
  els.photoUploadWrap.hidden = els.photoScenario.value === "visit";
}

function calculateAndRender() {
  els.totalPrice.textContent = rub(calculatePrice());
}

function checkWorkingTime() {
  const now = new Date();
  const hour = now.getHours();
  const minutes = now.getMinutes();
  const total = hour * 60 + minutes;

  const start = 10 * 60;
  const breakStart = 14 * 60;
  const breakEnd = 15 * 60;
  const end = 20 * 60;

  let message = "";

  if (total < start || total >= end) {
    message = "Точка закрыта. Заказ будет обработан в ближайший рабочий день с 10:00.";
  } else if (total >= breakStart && total < breakEnd) {
    message = "У нас перерыв до 15:00. Заказ можно оформить сейчас, обработаем после перерыва.";
  }

  els.timeNotice.hidden = !message;
  els.timeNotice.textContent = message;
}

function buildParams() {
  if (els.service.value === "print") {
    return {
      type: "Печать документов",
      colorMode: els.colorMode.value === "bw" ? "ЧБ" : "Цвет",
      pages: Number(els.pages.value || 1),
      copies: Number(els.copies.value || 1),
      lamination: els.lamination.checked,
      fileName: getFileName("file")
    };
  }

  return {
    type: "Фото на документы",
    scenario: els.photoScenario.value === "upload" ? "Загрузить свое фото" : "Приду сфотографироваться",
    docType: $("docType").value,
    blocks: Number(els.photoBlocks.value),
    retouch: els.retouch.checked,
    fileName: getFileName("photoFile")
  };
}

function paramsToText(params) {
  if (params.type === "Печать документов") {
    return `${params.colorMode}, ${params.pages} стр., ${params.copies} коп., ламинация: ${params.lamination ? "да" : "нет"}, файл: ${params.fileName || "не выбран"}`;
  }

  return `${params.scenario}, ${params.docType}, блоков: ${params.blocks}, ретушь: ${params.retouch ? "да" : "нет"}, файл: ${params.fileName || "не нужен"}`;
}

function createOrder(event) {
  event.preventDefault();

  const order = {
    id: `FS-${Date.now().toString().slice(-6)}`,
    phone: $("phone").value.trim(),
    service: els.service.value,
    params: buildParams(),
    branch: $("branch").value,
    comment: $("comment").value.trim(),
    price: calculatePrice(),
    status: "new",
    priceChangeReason: "",
    cancelReason: "",
    createdAt: new Date().toISOString(),
    notifications: [statusPushText.new]
  };

  const orders = loadOrders();
  orders.unshift(order);
  saveOrders(orders);

  els.orderForm.reset();
  updateServiceFields();
  updatePhotoScenario();
  checkWorkingTime();
  renderAll();

  alert(`Заказ ${order.id} создан. Статус: ${statusPushText.new}`);
}

function makeOrderCard(order, managerMode = false) {
  const tpl = $("orderCardTpl");
  const node = tpl.content.firstElementChild.cloneNode(true);

  node.querySelector(".order-id").textContent = order.id;
  node.querySelector(".status").textContent = statusLabels[order.status] || order.status;
  node.querySelector(".meta").textContent = `${order.phone} • ${order.branch}`;
  node.querySelector(".params").textContent = paramsToText(order.params);
  node.querySelector(".price").textContent = `Сумма: ${rub(order.price)}${order.priceChangeReason ? ` • причина: ${order.priceChangeReason}` : ""}`;

  const actions = node.querySelector(".actions");

  if (managerMode) {
    const buttons = [
      ["work", "Взять в работу"],
      ["payment", "Отправить СБП"],
      ["ready", "Готово"],
      ["canceled", "Отменить"]
    ];

    buttons.forEach(([status, label]) => {
      const btn = document.createElement("button");
      btn.textContent = label;
      btn.addEventListener("click", () => changeStatus(order.id, status));
      actions.appendChild(btn);
    });

    const editPrice = document.createElement("button");
    editPrice.textContent = "Изменить цену";
    editPrice.addEventListener("click", () => editOrderPrice(order.id));
    actions.appendChild(editPrice);

    if (order.params.fileName) {
      const fileInfo = document.createElement("button");
      fileInfo.textContent = `Файл: ${order.params.fileName}`;
      fileInfo.addEventListener("click", () => alert("В MVP файл хранится локально только как имя. Для продакшена подключите Supabase Storage/S3."));
      actions.appendChild(fileInfo);
    }
  } else if (order.status === "payment") {
    const copy = document.createElement("button");
    copy.textContent = "Скопировать номер СБП";
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(SBP_PHONE);
      alert(`Номер СБП скопирован: ${SBP_PHONE}`);
    });
    actions.appendChild(copy);
  }

  return node;
}

function changeStatus(orderId, status) {
  const orders = loadOrders();
  const order = orders.find((item) => item.id === orderId);
  if (!order) return;

  if (status === "canceled") {
    const reason = prompt("Причина отмены:", "Клиент отказался");
    if (!reason) return;
    order.cancelReason = reason;
    order.notifications.push(`${statusPushText.canceled}. Причина: ${reason}`);
  } else {
    order.notifications.push(statusPushText[status]);
  }

  order.status = status;
  saveOrders(orders);
  renderAll();

  alert(`Клиенту ушло уведомление: ${order.notifications.at(-1)}`);
}

function editOrderPrice(orderId) {
  const orders = loadOrders();
  const order = orders.find((item) => item.id === orderId);
  if (!order) return;

  const newPrice = Number(prompt("Новая цена:", order.price));
  if (!newPrice || newPrice < 1) return;

  const reason = prompt("Причина изменения цены: Больше страниц / Другой формат / Другое", "Больше страниц");
  if (!reason) return;

  order.price = newPrice;
  order.priceChangeReason = reason;
  order.notifications.push(`Изменение цены: ${rub(newPrice)}. Причина: ${reason}`);
  saveOrders(orders);
  renderAll();

  alert(`Клиенту ушло уведомление: ${order.notifications.at(-1)}`);
}

function renderClientOrders() {
  const orders = loadOrders();
  els.myOrders.innerHTML = "";

  if (!orders.length) {
    els.myOrders.innerHTML = "<p class='meta'>Пока заказов нет.</p>";
    return;
  }

  orders.slice(0, 8).forEach((order) => {
    els.myOrders.appendChild(makeOrderCard(order, false));
  });
}

function renderKanban() {
  const selectedBranch = els.managerBranch.value;
  const orders = loadOrders().filter((order) => selectedBranch === "all" || order.branch === selectedBranch);
  const statuses = ["new", "work", "payment", "ready"];

  els.kanban.innerHTML = "";

  statuses.forEach((status) => {
    const column = document.createElement("section");
    column.className = "column";
    column.innerHTML = `<h2>${statusLabels[status]}</h2>`;

    orders.filter((order) => order.status === status).forEach((order) => {
      column.appendChild(makeOrderCard(order, true));
    });

    els.kanban.appendChild(column);
  });
}

function renderAll() {
  renderClientOrders();
  renderKanban();
}

document.querySelectorAll("[data-service]").forEach((button) => {
  button.addEventListener("click", () => {
    els.service.value = button.dataset.service;
    updateServiceFields();
    document.querySelector("#orderForm").scrollIntoView({ behavior: "smooth" });
  });
});

["change", "input"].forEach((eventName) => {
  document.addEventListener(eventName, (event) => {
    if (event.target.closest("#orderForm")) {
      calculateAndRender();
    }
  });
});

els.service.addEventListener("change", updateServiceFields);
els.photoScenario.addEventListener("change", updatePhotoScenario);
els.orderForm.addEventListener("submit", createOrder);
els.managerBranch.addEventListener("change", renderKanban);

els.openManagerBtn.addEventListener("click", () => {
  els.clientApp.hidden = true;
  els.managerApp.hidden = false;
  renderKanban();
});

els.backClientBtn.addEventListener("click", () => {
  els.managerApp.hidden = true;
  els.clientApp.hidden = false;
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

checkWorkingTime();
updateServiceFields();
updatePhotoScenario();
renderAll();
