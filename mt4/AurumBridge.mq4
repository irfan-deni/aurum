//+------------------------------------------------------------------+
//| AurumBridge.mq4                                                  |
//|                                                                  |
//| Sends account figures, open positions and closed trades to       |
//| Aurum. It only reads: it contains no function that can open,     |
//| change or close an order, and it ignores everything the server   |
//| replies except whether the message was accepted.                 |
//|                                                                  |
//| Message format: src/lib/mt4/sync-schema.ts                       |
//+------------------------------------------------------------------+
#property copyright "Aurum"
#property version   "1.00"
#property strict

input string AurumUrl   = "";  // Aurum address, e.g. https://aurum.example.com
input string AurumToken = "";  // Token from the Accounts page

#define CHECK_SECONDS        5      // how often to look for changes
#define ACTIVE_SECONDS       60     // positions open and prices moving
#define IDLE_SECONDS         1800   // otherwise
#define QUIET_MARKET_SECONDS 600    // no price for this long: market closed
#define MAX_DRIFT_SECONDS    60     // allowed change between two prices
#define MAX_RETRY_SECONDS    300
#define TRADES_PER_MESSAGE   100    // server limit
#define MAX_POSITIONS        500    // server limit
#define REQUEST_TIMEOUT_MS   10000

string   endpoint = "";
int      sentTickets[];             // closed trades already accepted, sorted
bool     morePending = false;       // older closed trades still to send
string   lastPositions = "";        // to notice positions opening or closing
bool     started = false;
uint     lastAttempt = 0;           // GetTickCount() values
uint     lastPriceTick = 0;
int      waitSeconds = 0;
int      failures = 0;
datetime lastServerTime = 0;
int      lastDifference = INT_MAX / 2; // server time minus UTC at the last price
bool     sawPrice = false;
bool     offsetKnown = false;
int      utcOffset = 0;             // broker server time minus UTC, in seconds

//+------------------------------------------------------------------+
int OnInit()
  {
   endpoint = AurumUrl;
   while(StringLen(endpoint) > 0 && StringSubstr(endpoint, StringLen(endpoint) - 1) == "/")
      endpoint = StringSubstr(endpoint, 0, StringLen(endpoint) - 1);

   if(StringFind(endpoint, "https://") != 0 || StringFind(AurumToken, "aurum_") != 0)
     {
      Alert("Aurum: enter the https:// address and the token in the EA's inputs.");
      return(INIT_PARAMETERS_INCORRECT);
     }
   endpoint = endpoint + "/api/mt4/sync";

   // MT4 can keep these values when only the inputs change, so start clean.
   ArrayResize(sentTickets, 0);
   lastPositions = "";
   started = false;
   failures = 0;
   waitSeconds = 0;
   lastServerTime = TimeCurrent();
   if(GlobalVariableCheck(OffsetName()))
     {
      utcOffset = (int)GlobalVariableGet(OffsetName());
      offsetKnown = true;
     }

   if(!EventSetTimer(CHECK_SECONDS))
      return(INIT_FAILED);
   ShowStatus("starting");
   return(INIT_SUCCEEDED);
  }

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
  {
   EventKillTimer();
   Comment("");
  }

//+------------------------------------------------------------------+
//| A timer keeps reporting when no prices arrive, unlike OnTick.    |
//+------------------------------------------------------------------+
void OnTimer()
  {
   WatchServerTime();

   // Without a broker connection the figures are old. Staying silent makes
   // Aurum show MT4 as offline, which is the truth.
   if(!IsConnected() || AccountNumber() == 0)
     {
      ShowStatus("waiting for the broker connection");
      return;
     }
   if(!offsetKnown)
     {
      ShowStatus("waiting for the first price, to learn the broker's time zone");
      return;
     }

   string positions = PositionsFingerprint();
   bool changed = (positions != lastPositions);
   bool due = !started || SecondsSince(lastAttempt) >= waitSeconds;

   // A change is sent at once, unless the last attempt failed.
   if(due || (changed && failures == 0))
      Send(positions);
  }

//+------------------------------------------------------------------+
void Send(const string positions)
  {
   int nextReading = IDLE_SECONDS;
   if(positions != "" && MarketIsMoving())
      nextReading = ACTIVE_SECONDS;

   int batch[];
   string body = BuildMessage(nextReading, batch);
   started = true;
   lastAttempt = GetTickCount();
   if(body == "")
     {
      waitSeconds = CHECK_SECONDS;   // orders changed while reading them
      return;
     }

   int status = Post(body);
   lastAttempt = GetTickCount();

   if(status == 200)
     {
      RememberSent(batch);
      lastPositions = positions;
      failures = 0;
      waitSeconds = morePending ? CHECK_SECONDS : nextReading;
      ShowStatus("last sent " + TimeToString(TimeLocal(), TIME_DATE | TIME_SECONDS));
      return;
     }

   failures++;
   // 10, 20, 40... seconds. A refused message will not fix itself quickly.
   waitSeconds = MAX_RETRY_SECONDS;
   if((status < 400 || status >= 500) && failures < 6)
      waitSeconds = (int)MathMin(MAX_RETRY_SECONDS, 5 * MathPow(2, failures));
   ShowStatus(Explain(status));
   Print("Aurum: ", Explain(status), " Next try in ", waitSeconds, " seconds.");
  }

//+------------------------------------------------------------------+
int Post(const string body)
  {
   char data[];
   char reply[];
   string replyHeaders;
   string headers = "Content-Type: application/json\r\nAuthorization: Bearer " + AurumToken + "\r\n";

   // Drop the zero that ends the string; it is not part of the JSON.
   int size = StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(data, size - 1);

   ResetLastError();
   int status = WebRequest("POST", endpoint, headers, REQUEST_TIMEOUT_MS, data, reply, replyHeaders);
   if(status == -1)
      Print("Aurum: WebRequest error ", GetLastError());
   return(status);
  }

//+------------------------------------------------------------------+
string Explain(const int status)
  {
   if(status == -1)
      return("could not reach Aurum. Check the internet, and that its address is allowed under Tools > Options > Expert Advisors.");
   if(status == 401)
      return("the token was refused. Create a new one on the Accounts page.");
   if(status == 409)
      return("this token belongs to a different MT4 account. Check account number, server, currency and demo or live.");
   if(status == 422)
      return("Aurum could not accept the message. Check that this computer's clock is right.");
   return("Aurum answered with error " + IntegerToString(status) + ".");
  }

//+------------------------------------------------------------------+
//| JSON. Amounts are sent as text so no digits are lost.            |
//+------------------------------------------------------------------+
string BuildMessage(const int nextReading, int &batch[])
  {
   int totalBefore = OrdersTotal();
   string open = "";
   int openCount = 0;
   for(int i = 0; i < totalBefore; i++)
     {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES))
         return("");
      if(OrderType() > OP_SELL)
         continue;   // pending orders are not positions
      if(openCount > 0)
         open = open + ",";
      // For an open order, OrderClosePrice() is the current price.
      open = open + "{" + TradeFields() + ",\"currentPrice\":" + Price(OrderClosePrice()) + "}";
      openCount++;
     }
   if(OrdersTotal() != totalBefore)
      return("");
   if(openCount > MAX_POSITIONS)
     {
      Print("Aurum: more than ", MAX_POSITIONS, " open positions is not supported.");
      return("");
     }

   string closed = "";
   int closedCount = 0;
   morePending = false;
   ArrayResize(batch, 0);
   // Newest first, so recent trades appear before a long history.
   for(int j = OrdersHistoryTotal() - 1; j >= 0; j--)
     {
      if(!OrderSelect(j, SELECT_BY_POS, MODE_HISTORY))
         continue;
      // Skips cancelled pending orders, deposits, withdrawals and credit.
      if(OrderType() > OP_SELL || OrderCloseTime() == 0 || WasSent(OrderTicket()))
         continue;
      if(closedCount == TRADES_PER_MESSAGE)
        {
         morePending = true;
         break;
        }
      if(closedCount > 0)
         closed = closed + ",";
      closed = closed + "{" + TradeFields() + ",\"closePrice\":" + Price(OrderClosePrice())
               + ",\"closedAt\":" + Utc(OrderCloseTime()) + "}";
      ArrayResize(batch, closedCount + 1);
      batch[closedCount] = OrderTicket();
      closedCount++;
     }

   string mode = "live";
   if(AccountInfoInteger(ACCOUNT_TRADE_MODE) != ACCOUNT_TRADE_MODE_REAL)
      mode = "demo";

   return("{\"version\":1,\"account\":{\"login\":\"" + IntegerToString(AccountNumber())
          + "\",\"server\":" + Text(AccountServer())
          + ",\"mode\":\"" + mode
          + "\",\"currency\":" + Text(AccountCurrency())
          + "},\"snapshot\":{\"capturedAt\":" + IntegerToString((long)TimeGMT())
          + ",\"balance\":" + Money(AccountBalance())
          + ",\"equity\":" + Money(AccountEquity())
          + ",\"margin\":" + Money(AccountMargin())
          + ",\"freeMargin\":" + Money(AccountFreeMargin())
          + ",\"nextReadingSeconds\":" + IntegerToString(nextReading)
          + "},\"positions\":[" + open + "],\"closedTrades\":[" + closed + "]}");
  }

//+------------------------------------------------------------------+
string TradeFields()
  {
   string side = "buy";
   if(OrderType() == OP_SELL)
      side = "sell";
   return("\"ticket\":" + IntegerToString(OrderTicket())
          + ",\"symbol\":" + Text(OrderSymbol())
          + ",\"side\":\"" + side
          + "\",\"lots\":" + Money(OrderLots())
          + ",\"openPrice\":" + Price(OrderOpenPrice())
          + ",\"openedAt\":" + Utc(OrderOpenTime())
          + ",\"stopLoss\":" + OptionalPrice(OrderStopLoss())
          + ",\"takeProfit\":" + OptionalPrice(OrderTakeProfit())
          + ",\"profit\":" + Money(OrderProfit())
          + ",\"swap\":" + Money(OrderSwap())
          + ",\"commission\":" + Money(OrderCommission()));
  }

string Money(const double value) { return("\"" + DoubleToString(value, 2) + "\""); }
string Price(const double value) { return("\"" + DoubleToString(value, 5) + "\""); }

string OptionalPrice(const double value)
  {
   if(value == 0)
      return("null");   // MT4 uses zero for "not set"
   return(Price(value));
  }

string Utc(const datetime serverTime)
  {
   return(IntegerToString((long)serverTime - utcOffset));
  }

string Text(string value)
  {
   StringReplace(value, "\\", "\\\\");
   StringReplace(value, "\"", "\\\"");
   return("\"" + value + "\"");
  }

//+------------------------------------------------------------------+
//| Broker time zone and market activity                             |
//+------------------------------------------------------------------+
void WatchServerTime()
  {
   datetime serverTime = TimeCurrent();   // time of the latest price
   if(serverTime == lastServerTime || serverTime == 0)
      return;
   lastServerTime = serverTime;

   // On connecting, MT4 can jump to the time of an old price, such as Friday's
   // last one. Only trust two prices in a row that give the same difference.
   int difference = (int)((long)serverTime - (long)TimeGMT());
   bool consistent = MathAbs(difference - lastDifference) <= MAX_DRIFT_SECONDS;
   lastDifference = difference;
   if(!consistent)
      return;
   lastPriceTick = GetTickCount();
   sawPrice = true;

   // Time zones are whole half hours; the rest is delay or clock error.
   int offset = (int)MathRound(difference / 1800.0) * 1800;
   if(!offsetKnown || offset != utcOffset)
     {
      utcOffset = offset;
      offsetKnown = true;
      GlobalVariableSet(OffsetName(), utcOffset);   // remembered for weekends
     }
  }

bool MarketIsMoving()
  {
   return(sawPrice && SecondsSince(lastPriceTick) < QUIET_MARKET_SECONDS);
  }

string OffsetName() { return("AurumUtcOffset_" + AccountServer()); }

int SecondsSince(const uint tick) { return((int)((GetTickCount() - tick) / 1000)); }

//+------------------------------------------------------------------+
string PositionsFingerprint()
  {
   string result = "";
   for(int i = 0; i < OrdersTotal(); i++)
      if(OrderSelect(i, SELECT_BY_POS, MODE_TRADES) && OrderType() <= OP_SELL)
         result = result + IntegerToString(OrderTicket()) + ":" + DoubleToString(OrderLots(), 2) + ";";
   return(result);
  }

//+------------------------------------------------------------------+
//| Resending after a restart is harmless: Aurum ignores duplicates. |
//+------------------------------------------------------------------+
bool WasSent(const int ticket)
  {
   if(ArraySize(sentTickets) == 0)
      return(false);
   return(sentTickets[ArrayBsearch(sentTickets, ticket)] == ticket);
  }

void RememberSent(const int &batch[])
  {
   int added = ArraySize(batch);
   if(added == 0)
      return;
   int size = ArraySize(sentTickets);
   ArrayResize(sentTickets, size + added, 1000);
   for(int i = 0; i < added; i++)
      sentTickets[size + i] = batch[i];
   ArraySort(sentTickets);
  }

void ShowStatus(const string status) { Comment("Aurum: ", status); }
//+------------------------------------------------------------------+
