import { expect, test } from "@playwright/test";
import ru from "../messages/ru.json";
import uz from "../messages/uz.json";

test.describe("home", () => {
  test("loads in Uzbek", async ({ page }) => {
    await page.goto("/uz");
    await expect(page).toHaveURL(/\/uz$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(uz.Home.headline);
    await expect(page.getByRole("link", { name: /Bahor Bistro/ }).first()).toBeVisible();
  });

  test("loads in Russian", async ({ page }) => {
    await page.goto("/ru");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.Home.headline);
    await expect(page.getByRole("link", { name: /Bahor Bistro/ }).first()).toBeVisible();
  });

  test("language switch keeps the page and changes the language", async ({ page }) => {
    await page.goto("/uz");
    await page.getByRole("navigation", { name: uz.Nav.language }).getByRole("link", { name: "Ру" }).click();
    await expect(page).toHaveURL(/\/ru$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.Home.headline);

    await page.getByRole("navigation", { name: ru.Nav.language }).getByRole("link", { name: "O'z" }).click();
    await expect(page).toHaveURL(/\/uz$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(uz.Home.headline);
  });

  test("search filters the list and puts the query in the URL", async ({ page }) => {
    await page.goto("/uz");
    await page.getByRole("searchbox").fill("Zarafshon");
    await page.getByRole("search").getByRole("button", { name: uz.Home.submit, exact: true }).click();

    await expect(page).toHaveURL(/[?&]q=Zarafshon/);
    const results = page.getByRole("region", { name: uz.Home.resultsTitle }).or(page.locator("section[aria-labelledby=results-title]"));
    await expect(results.getByRole("link", { name: /Zarafshon Grill/ }).first()).toBeVisible();
    await expect(results.getByRole("link", { name: /Bahor Bistro/ })).toHaveCount(0);
  });
});
