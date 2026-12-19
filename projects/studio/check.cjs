const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const base of process.argv.length > 2
      ? process.argv.slice(2)
      : ["http://127.0.0.1:5173/src/apps/"]) {
      const p = await b.newPage({ viewport: { width: 1250, height: 940 } });
      p.setDefaultTimeout(4500);
      p.on("pageerror", console.error);
      const live = base.includes("18100");
      const open = async (name) => {
        await p.goto(base + name + ".html");
        await p.locator("h1").waitFor();
        await p.waitForFunction(
          () => !document.querySelector("fieldset").disabled,
        );
      };
      const click = async (text) => {
        await p
          .getByRole("button", { name: text, exact: true })
          .first()
          .click();
        await p.waitForFunction(
          () => !document.querySelector("fieldset").disabled,
        );
      };
      const check = async (name) => {
        if (!live) await p.locator("header").waitFor();
        for (const width of [320, 390, 800, 1440]) {
          await p.setViewportSize({ width, height: 900 });
          assert.equal(
            await p.evaluate(() => document.documentElement.scrollWidth),
            width,
            name + " " + width,
          );
        }
        console.log(name, live ? "API" : "static", "PASS");
      };
      await open("bank");
      await click("Перевести");
      const balance = await p.locator("strong").first().innerText();
      await click("Повторить запрос");
      assert.equal(await p.locator("strong").first().innerText(), balance);
      await p.getByText("Повтор обработан", { exact: false }).waitFor();
      await check("bank");
      await open("desk");
      await p.locator("input").first().fill("Зенит");
      await click("Добавить сделку");
      await click("Дальше →");
      await p.locator("article").nth(1).getByText("Зенит").first().waitFor();
      await check("desk");
      await open("shop");
      await click("Добавить Orbit Mini");
      await click("Оформить заказ");
      await p.getByText("Заказ оформлен").waitFor();
      await click("Управление складом");
      if (live)
        await p.locator("input").fill(process.env.ADMIN_KEY || "local-demo");
      await click("Поставить 5 шт.");
      await p.getByText("Готово").waitFor();
      await click("Витрина");
      await check("shop");
      await open("watch");
      await p.waitForFunction(
        () => !!document.querySelector("polyline")?.getAttribute("points"),
      );
      await click("Пауза");
      await click("Продолжить");
      await check("watch");
      await open("forge");
      await p.locator("input").fill("Новый маршрут");
      await click("Создать запрос");
      await p.locator("select").selectOption("mira");
      await click("Одобрить");
      await p.locator("select").selectOption("alex");
      await click("Объединить");
      await p.getByText("Объединено", { exact: false }).first().waitFor();
      await check("forge");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
