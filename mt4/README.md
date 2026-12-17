# Aurum Bridge for MetaTrader 4

`AurumBridge.mq4` is an Expert Advisor (EA) that sends account figures, open
positions and closed trades to Aurum. It cannot trade.

> **Status: not yet compiled or run in MT4.** Use a demo account first, and
> compare every figure with MT4 before connecting a live account.

## Before you start

- A Windows PC with MT4, logged in to the account.
- Aurum online at an `https://` address. `localhost` will not work.
- The PC's clock and time zone set automatically by Windows.

## 1. Get a token

In Aurum, open **Accounts** and add the MT4 account. The account number, server
and currency must match MT4 exactly. Then choose **Create token** and copy it.
It is shown only once.

## 2. Install

1. In MT4, choose **File > Open Data Folder**, then open `MQL4`, then `Experts`.
2. Copy `AurumBridge.mq4` there.
3. Double-click it to open MetaEditor, then press **F7**. It should report
   0 errors.
4. In MT4's Navigator, right-click **Expert Advisors** and choose **Refresh**.

## 3. Allow the connection

1. Choose **Tools > Options > Expert Advisors**.
2. Tick **Allow WebRequest for listed URL** and add the Aurum address.
3. Leave **Allow automated trading** off if you can. If the EA never sends
   anything, turn it on: some MT4 versions do not run EAs without it. This EA
   still cannot trade.

## 4. Show the full history

In the **Terminal** panel, open **Account History**, right-click and choose
**All History**. MT4 only gives an EA the trades shown on that tab.

## 5. Start it

1. Open a separate chart for a symbol that is always active, such as XAUUSD. A
   chart can hold only one EA, so do not use one that already has an EA.
2. Drag **AurumBridge** onto it. On the **Common** tab, leave **Allow live
   trading** unticked.
3. On the **Inputs** tab, enter the Aurum address and the token.
4. The chart's top-left corner shows `Aurum: last sent ...` when it works.

If it stays on "waiting for the first price", the market is closed. It needs a
few prices to learn the broker's time zone, and remembers it afterwards.

## Problems

| Message                              | What to do                                                        |
| ------------------------------------ | ----------------------------------------------------------------- |
| Could not reach Aurum                | Check the internet and step 3                                     |
| The token was refused                | Create a new token and enter it in the inputs                     |
| Token belongs to a different account | Match number, server, currency and demo/live on the Accounts page |
| Could not accept the message         | Correct the PC's clock                                            |

The **Experts** tab of the Terminal panel has more detail.

## Good to know

- It reports every minute while positions are open and prices are moving, at
  once when a position opens or closes, and otherwise every 30 minutes.
- MT4 must stay open. If the PC sleeps, Aurum shows MT4 as offline.
- Times of trades made before the broker's last daylight-saving change can be
  one hour off.
- The token is visible in the EA's inputs. It can only send data for this one
  account. If someone else may have seen it, replace it on the Accounts page.
