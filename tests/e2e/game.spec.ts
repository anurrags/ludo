import { test, expect } from '@playwright/test';

test('Full Game Flow', async ({ browser }) => {
  // Create two isolated contexts for two players
  const context1 = await browser.newContext();
  const context2 = await browser.newContext();
  
  const page1 = await context1.newPage();
  const page2 = await context2.newPage();

  page1.on('console', msg => console.log('PAGE 1 LOG:', msg.text()));
  page2.on('console', msg => console.log('PAGE 2 LOG:', msg.text()));
  page1.on('pageerror', err => console.log('PAGE 1 ERROR:', err));
  
  // 1. Register User A (Player 1)
  await page1.goto('/signup');
  const user1 = `userA_${Date.now()}`;
  await page1.fill('input[type="text"]', user1);
  await page1.fill('input[type="email"]', `${user1}@test.com`);
  await page1.fill('input[type="password"]', 'password123');
  await page1.click('button[type="submit"]');
  
  // Expect redirect to dashboard
  await expect(page1).toHaveURL('/');
  await expect(page1.getByText(`Welcome, ${user1}`)).toBeVisible();

  // 2. Register User B (Player 2)
  await page2.goto('/signup');
  const user2 = `userB_${Date.now()}`;
  await page2.fill('input[type="text"]', user2);
  await page2.fill('input[type="email"]', `${user2}@test.com`);
  await page2.fill('input[type="password"]', 'password123');
  await page2.click('button[type="submit"]');
  
  await expect(page2).toHaveURL('/');

  // 3. User A creates game
  await page1.click('text=Create Game');
  // Should redirect to game room. URL contains ID.
  await expect(page1).toHaveURL(/\/game\/[a-f0-9]+/);
  const gameUrl = page1.url();
  const gameId = gameUrl.split('/').pop();
  console.log(`Game Created: ${gameId}`);

  // 4. User B joins game
  // In Dashboard, enter ID and join
  // Wait for Dashboard to settle (ensure Create Game button is there for User B too, verifying we assume User B is on Dashboard)
  await expect(page2.getByText(`Welcome, ${user2}`)).toBeVisible();
  await page2.fill('input[placeholder="Enter Game ID"]', gameId!);
  await page2.click('text=Join Game');
  
  await expect(page2).toHaveURL(gameUrl);

  // 5. Verify Game Room State
  await expect(page1.getByText(`Game Room: ${gameId}`)).toBeVisible();
  await expect(page2.getByText(`Game Room: ${gameId}`)).toBeVisible();

  // Check players listed
  await expect(page1.getByText(user1)).toBeVisible();
  await expect(page1.getByText(user2)).toBeVisible();
  
  await expect(page2.getByText(user1)).toBeVisible();
  await expect(page2.getByText(user2)).toBeVisible();
  
  // Check board rendered (Grid container present)
  // We can look for the board container class or check for pieces
  // Red pieces should be visible
  // We used specific classes or styles. Let's check for pieces.
  // There should be 8 pieces total (4 each).
  // Or check for "Roll Dice" button for Turn 1 (Red/User A).
  // User A should see Roll Dice. User B should NOT.
  
  await expect(page1.getByText('Roll Dice')).toBeVisible(); 
  await expect(page2.getByText('Roll Dice')).not.toBeVisible();

  // 6. User A Rolls Dice
  await page1.click('text=Roll Dice');
  
  // Check Dice Value update
  // Since mock random is not mocked here, we just check generic update or network activity?
  // We can check if "Dice:" text changes from "-" to a number?
  // Or wait for "Roll Dice" to disappear (if turn switches, though on 6 it stays).
  // Let's just check that a dice roll happened.
  // We expect "Dice: X" where X is number.
  
  // Wait for socket event... difficult in pure E2E without intercept.
  // We can check if `Dice: -` goes away.
  await expect(page1.getByText('Dice: -')).not.toBeVisible({ timeout: 5000 });
  await expect(page2.getByText('Dice: -')).not.toBeVisible({ timeout: 5000 });
  
  // End of flow
});
