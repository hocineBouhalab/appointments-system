# Loyalty Discount Implementation Comparison: Internal vs Public Bookings

## Executive Summary
**CRITICAL FINDING**: Internal (authenticated) appointments and external (public) bookings handle loyalty discounts **completely differently**. Internal appointments have **NO loyalty discount logic implemented**, while public bookings have a complete loyalty system.

---

## 1. PUBLIC BOOKINGS (External) - `BookingPage.jsx` + `publicBookingStore.js`

### Location
- **UI Component**: [src/component/booking/BookingPage.jsx](src/component/booking/BookingPage.jsx#L169)
- **Store Logic**: [src/store/publicBookingStore.js](src/store/publicBookingStore.js#L17)
- **Service Backend**: [src/services/publicBookingService.js](src/services/publicBookingService.js#L204)

### Flow

#### Step 1: Check Loyalty **Before** Submission (Line 315)
```javascript
await checkLoyaltyStatus(uid, clientPhone);
```

**Location**: [src/store/publicBookingStore.js](src/store/publicBookingStore.js#L17)

**What happens**:
```javascript
checkLoyaltyStatus: async (uid, phoneNumber) => {
  // 1. Get visit count
  const visits = await publicBookingService.checkClientLoyalty(uid, phoneNumber);
  
  // 2. Fetch provider's loyalty program settings
  const providerInfo = await publicBookingService.fetchProviderInfo(uid);
  
  // 3. Determine loyalty tier based on visits
  const sortedTiers = [...providerInfo.loyaltyProgram.tiers].sort((a, b) => 
    b.requiredBookings - a.requiredBookings
  );
  
  for (const tier of sortedTiers) {
    if (visits >= tier.requiredBookings) {
      currentTier = tier;  // ✅ Found matching tier
      break;
    }
  }
  
  // 4. Store in state
  set({ clientLoyaltyVisits: visits, clientLoyaltyTier: currentTier });
}
```

**Data Used**:
- `clientLoyaltyTier` object contains:
  - `name`: Tier name (e.g., "Gold", "Silver")
  - `discountPercentage`: Discount % (e.g., 10, 15, 20)
  - `includedServiceIds`: Array of eligible service IDs (empty = all eligible)
  - `requiredBookings`: Number of visits needed to reach this tier

#### Step 2: Apply Discount During Service Selection
**Location**: [src/component/booking/BookingPage.jsx](src/component/booking/BookingPage.jsx#L169)

```javascript
const isServiceEligibleForLoyalty = (srv) => {
  if (!clientLoyaltyTier) return false;
  
  const includedServiceIds = Array.isArray(clientLoyaltyTier.includedServiceIds)
    ? clientLoyaltyTier.includedServiceIds
    : [];

  // Match dashboard behavior: if no services specified, apply discount to all
  if (includedServiceIds.length === 0) return true;
  return includedServiceIds.includes(srv.id);
};

const getFinalPrice = (srv) => {
  const price = parseFloat(srv.price) || 0;
  if (!clientLoyaltyTier) return price;
  if (!isServiceEligibleForLoyalty(srv)) return price;
  
  // ✅ APPLY DISCOUNT
  return price - (price * (clientLoyaltyTier.discountPercentage / 100));
};
```

**Discount Calculation**:
- Formula: `finalPrice = basePrice - (basePrice * discountPercentage / 100)`
- Example: $100 service with 10% discount = $100 - $10 = $90

#### Step 3: Build Appointment Data with Discount Info
**Location**: [src/component/booking/BookingPage.jsx](src/component/booking/BookingPage.jsx#L333-L365)

```javascript
const subtotal = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
const totalPrice = selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0);
const discountAmount = Math.max(0, subtotal - totalPrice);

const appointmentData = {
  name: clientName,
  number: clientPhone,
  date: selectedDate,
  time: selectedTime,
  services: selectedServices.map(s => ({
    id: s.id,
    name: s.name,
    price: getFinalPrice(s),           // ✅ DISCOUNTED PRICE
    originalPrice: parseFloat(s.price), // ✅ ORIGINAL PRICE PRESERVED
    duration: s.duration,
    workerId: workerSelections[s.id],
    // ... other fields
  })),
  price: totalPrice,                   // ✅ DISCOUNTED TOTAL
  subtotal,                            // ✅ ORIGINAL SUBTOTAL
  discount: discountAmount,            // ✅ DISCOUNT AMOUNT
  loyaltyTier: clientLoyaltyTier?.name, // ✅ TIER NAME STORED
  status: "pending",
  // ... other fields
};
```

#### Step 4: Save to Database
**Location**: [src/services/publicBookingService.js](src/services/publicBookingService.js#L204)

The appointment record in Firestore includes:
- `price`: The discounted price ✅
- `originalPrice`: Base price (per service)
- `discount`: Total discount amount ✅
- `loyaltyTier`: Tier name ✅
- `services[].price`: Discounted price for each service ✅
- `services[].originalPrice`: Original price for each service ✅

#### Step 5: Sync to Client Record
**Location**: [src/services/clientsService.js](src/services/clientsService.js) + [src/store/publicBookingStore.js](src/store/publicBookingStore.js#L70)

When saving appointment to client's history:
```javascript
const historyEntry = buildAppointmentHistoryEntry(appointmentData, now);
// This includes the DISCOUNTED price
await updateDoc(clientRef, {
  appointments: arrayUnion(historyEntry),
  totalSpent: increment(Number(appointmentData.price || 0)), // DISCOUNTED PRICE COUNTED
  lastVisit: now,
});
```

---

## 2. INTERNAL APPOINTMENTS (Dashboard) - `Modul.jsx` + `appointmentsStore.jsx`

### Location
- **UI Component**: [src/component/Info/Modul.jsx](src/component/Info/Modul.jsx#L26)
- **Store Logic**: [src/store/appointmentsStore.jsx](src/store/appointmentsStore.jsx#L123)
- **Service Backend**: [src/services/appointmentsService.js](src/services/appointmentsService.js#L77)

### Flow

#### Step 1: Build Appointment Data
**Location**: [src/component/Info/Modul.jsx](src/component/Info/Modul.jsx#L185)

```javascript
const appointmentInfo = {
  ...value,
  uid: userUid,
  duration: selectedService?.duration || 30,
  capacity: selectedService?.capacity || 1,
  capacityByDay: selectedService?.capacityByDay || null,
};
```

**Where `value` comes from**:
```javascript
const [value, setvalue] = useState({
  date: "",
  service: "",
  name: "",
  email: "",
  number: "",
  price: "",  // Set by service selection
  time: "",
  serviceId: "",
  service_ar: "",
  status: "pending",
});

// When service is selected:
onChange={(serviceId) => {
  const serviceName = services.find((service) => service.id === serviceId);
  setvalue({
    ...value,
    serviceId,
    service: serviceName?.name,
    service_ar: serviceName?.name_ar || serviceName?.name,
    price: serviceName?.price || "",  // ❌ BASE PRICE, NO DISCOUNT
  });
}}
```

**Key Differences from Public Bookings**:
- ❌ NO `checkLoyaltyStatus()` call
- ❌ NO `getFinalPrice()` calculation
- ❌ NO loyalty tier lookup
- ❌ NO `clientLoyaltyTier` object
- ❌ NO discount calculation
- ✅ Just uses `serviceName?.price` directly

#### Step 2: Submit Appointment
**Location**: [src/component/Info/Modul.jsx](src/component/Info/Modul.jsx#L189)

```javascript
await addAppointements(appointmentInfo, user, {
  type: "pending",
  title: t('notifications.newAppointment'),
  clientName: value.name,
  amount: value.price,  // ❌ BASE PRICE, NO DISCOUNT
  // ... notification data
});
```

#### Step 3: Process in Store
**Location**: [src/store/appointmentsStore.jsx](src/store/appointmentsStore.jsx#L123)

```javascript
addAPpointements: async (info, user, item, allServices = []) => {
  try {
    const now = new Date().toISOString();

    // ❌ NO CLIENT LOYALTY CHECK
    const clientResult = await clientsService.updateClientWithAppointment(info, user, now);
    if (clientResult?.id) {
      info.clientId = clientResult.id;
    }
    
    await appointmentsService.addAppointment(info, user, now, item, allServices);
  } catch (error) {
    // error handling
  }
}
```

#### Step 4: Save to Database
**Location**: [src/services/appointmentsService.js](src/services/appointmentsService.js#L77)

The appointment record in Firestore includes:
- `price`: The base service price ❌ NO DISCOUNT
- NO `originalPrice` field
- NO `discount` field
- NO `loyaltyTier` field
- NO `subtotal` field

Examples from the code:
```javascript
const finalData = JSON.parse(JSON.stringify({
  ...appointmentData,  // This includes price WITHOUT discount
  uid,
  time: appointmentTime,
  createdAt: nowString,
  createdAtNum: Date.now(),
}, (key, value) => value === undefined ? null : value));

// Later saved as:
transaction.set(appointmentRef, finalData);  // ❌ price is base price
```

#### Step 5: Update Client Record
**Location**: [src/services/clientsService.js](src/services/clientsService.js) + [src/store/appointmentsStore.jsx](src/store/appointmentsStore.jsx#L123)

```javascript
const clientResult = await clientsService.updateClientWithAppointment(info, user, now);
```

This calls:
```javascript
await updateDoc(clientRef, {
  appointments: arrayUnion(historyEntry),
  totalSpent: increment(Number(appointmentData.price || 0)), // ❌ BASE PRICE COUNTED
  lastVisit: now,
});
```

---

## 3. DETAILED COMPARISON TABLE

| Aspect | Internal Appointments (Dashboard) | External Bookings (Public Page) |
|--------|-----------------------------------|--------------------------------|
| **Loyalty Status Check** | ❌ NOT DONE | ✅ YES - `checkLoyaltyStatus()` |
| **Visit Count Lookup** | ❌ NOT DONE | ✅ YES - `getPublicLoyaltyVisitCount()` |
| **Tier Determination** | ❌ NOT DONE | ✅ YES - Finds matching tier |
| **Service Eligibility Check** | ❌ NOT DONE | ✅ YES - `isServiceEligibleForLoyalty()` |
| **Discount Calculation** | ❌ NOT DONE | ✅ YES - `getFinalPrice()` |
| **Price Stored** | Base price only | **TWO** prices stored |
| | - `price` = base | - `price` = discounted ✅ |
| | | - `originalPrice` = base ✅ |
| **Discount Amount Tracked** | ❌ NOT TRACKED | ✅ YES - `discount` field |
| **Loyalty Tier Name Stored** | ❌ NOT STORED | ✅ YES - `loyaltyTier` field |
| **Subtotal Tracked** | ❌ NOT TRACKED | ✅ YES - `subtotal` field |
| **Service-Level Prices** | Base price only | **TWO** prices per service |
| | | - `price` = discounted |
| | | - `originalPrice` = base |
| **Client Total Spent Calculation** | Uses base price ❌ | Uses discounted price ✅ |
| **Loyalty Count Impact** | Counts "confirmed"/"completed" only | Counts "pending"/"confirmed" for public source |
| **Component File** | [Modul.jsx](src/component/Info/Modul.jsx#L185) | [BookingPage.jsx](src/component/booking/BookingPage.jsx#L169) |
| **Store File** | [appointmentsStore.jsx](src/store/appointmentsStore.jsx#L123) | [publicBookingStore.js](src/store/publicBookingStore.js#L17) |
| **Service File** | [appointmentsService.js](src/services/appointmentsService.js#L77) | [publicBookingService.js](src/services/publicBookingService.js#L204) |

---

## 4. DATA STRUCTURE DIFFERENCES

### Public Booking - Appointment Record in Firestore
```javascript
{
  id: "apt_001",
  name: "Ahmed",
  number: "966501234567",
  date: "2024-06-07",
  time: "14:30",
  price: 90,              // ✅ DISCOUNTED
  originalPrice: 100,     // ✅ ORIGINAL (not per-service)
  discount: 10,           // ✅ AMOUNT
  loyaltyTier: "Gold",    // ✅ TIER NAME
  subtotal: 90,           // ✅ ORIGINAL SUBTOTAL (if multi-service)
  status: "pending",
  services: [
    {
      id: "svc_001",
      name: "Hair Cut",
      price: 90,          // ✅ DISCOUNTED
      originalPrice: 100, // ✅ ORIGINAL
      duration: 30,
      workerId: "wkr_001"
    }
  ],
  source: "public_booking"
}
```

### Internal Appointment - Appointment Record in Firestore
```javascript
{
  id: "apt_002",
  name: "Ahmed",
  number: "966501234567",
  date: "2024-06-07",
  time: "14:30",
  price: 100,             // ❌ BASE PRICE ONLY
  // ❌ NO originalPrice
  // ❌ NO discount
  // ❌ NO loyaltyTier
  // ❌ NO subtotal
  status: "pending",
  service: "Hair Cut",
  serviceId: "svc_001",
  duration: 30,
  // ❌ No services array as detailed
}
```

### Client Record - totalSpent Field
```javascript
// Public Booking creates appointment with $90 discounted price
await updateDoc(clientRef, {
  totalSpent: increment(90)  // Discounted amount counted ✅
});

// Internal Appointment creates appointment with $100 base price
await updateDoc(clientRef, {
  totalSpent: increment(100)  // Base amount counted ❌ (no loyalty benefit)
});
```

---

## 5. BUSINESS LOGIC ISSUE

### Problem Scenario
1. Customer books via public link → Gets 10% loyalty discount
   - Stored as: `price: 90`, `discount: 10`, `subtotal: 100`
   - Client record updated: `totalSpent += 90` (only what they paid)

2. Same customer books via dashboard → NO discount applied
   - Stored as: `price: 100`, no discount fields
   - Client record updated: `totalSpent += 100` (full price)

3. Impact on Next Loyalty Reward:
   - If tier uses "totalSpent" as metric: Inflated ❌
   - If tier uses "visit count": Different rules apply (pending vs confirmed)

---

## 6. WHERE LOYALTY DISCOUNT IS CHECKED

### For Public Bookings
- **Entry Point**: [BookingPage.jsx line 315](src/component/booking/BookingPage.jsx#L315)
  ```javascript
  await checkLoyaltyStatus(uid, clientPhone);
  ```

- **Fetches Visit Count**: [publicBookingService.js line 119](src/services/publicBookingService.js#L119)
  ```javascript
  checkClientLoyalty: async (uid, phoneNumber) => {
    return clientsService.getPublicLoyaltyVisitCount(uid, phoneNumber);
  }
  ```

- **Counts Visits by Status**: [clientsService.js](src/services/clientsService.js)
  ```javascript
  // For public bookings: count both pending and confirmed
  // For internal bookings: count only confirmed and completed
  ```

### For Internal Appointments
- ❌ **NO LOYALTY CHECK PERFORMED**
- ❌ **NO VISIT COUNT LOOKUP**
- ❌ **NO TIER DETERMINATION**
- ❌ **NO SERVICE ELIGIBILITY CHECK**

---

## 7. KEY FINDINGS

### ✅ What Public Bookings Do Correctly
1. ✅ Check loyalty status BEFORE creating appointment
2. ✅ Look up client's visit count using `getPublicLoyaltyVisitCount()`
3. ✅ Determine loyalty tier based on visits
4. ✅ Check if service is eligible for discount
5. ✅ Calculate discounted price
6. ✅ Store both original and discounted prices
7. ✅ Track discount amount separately
8. ✅ Store loyalty tier name for transparency
9. ✅ Apply discount in client's spend calculation

### ❌ What Internal Appointments Are Missing
1. ❌ NO loyalty status lookup
2. ❌ NO visit count check
3. ❌ NO tier determination
4. ❌ NO service eligibility check
5. ❌ NO discount calculation or application
6. ❌ NO discount stored
7. ❌ NO loyalty tier information stored
8. ❌ No distinction between original and discounted price
9. ❌ NO discount applied in client's spend

---

## 8. RECOMMENDED FIXES

To align internal appointments with public bookings, implement:

1. **In Modul.jsx** (Component):
   - Add loyalty lookup before submission
   - Calculate discount using the same `getFinalPrice()` logic
   - Store discount info in appointment data

2. **In appointmentsStore.jsx** (Store):
   - Before calling `addAPpointements()`, check loyalty status
   - Pass `clientLoyaltyTier` to appointment service

3. **In appointmentsService.js** (Backend):
   - Accept loyalty discount information in `appointmentData`
   - Store original and discounted prices separately
   - Track discount amount

4. **In clientsService.js** (Client Update):
   - Use discounted price when calculating `totalSpent`
   - OR create separate calculations for different metrics

---

## 9. FILE REFERENCES

| Purpose | File | Line |
|---------|------|------|
| Public booking UI | [BookingPage.jsx](src/component/booking/BookingPage.jsx) | 1-999 |
| getFinalPrice logic | [BookingPage.jsx](src/component/booking/BookingPage.jsx#L169) | 169 |
| Loyalty check trigger | [BookingPage.jsx](src/component/booking/BookingPage.jsx#L315) | 315 |
| Public store | [publicBookingStore.js](src/store/publicBookingStore.js) | 1-200 |
| Loyalty tier logic | [publicBookingStore.js](src/store/publicBookingStore.js#L17) | 17-50 |
| Public service | [publicBookingService.js](src/services/publicBookingService.js) | 200-600 |
| Internal UI form | [Modul.jsx](src/component/Info/Modul.jsx) | 1-500 |
| Service selection | [Modul.jsx](src/component/Info/Modul.jsx#L185) | 185-210 |
| Internal store | [appointmentsStore.jsx](src/store/appointmentsStore.jsx) | 123-150 |
| Internal service | [appointmentsService.js](src/services/appointmentsService.js) | 77-200 |
| Client service | [clientsService.js](src/services/clientsService.js) | 1-400 |
| Visit count logic | [clientsService.js](src/services/clientsService.js) | 65-150 |

---

## Summary
**Internal appointments completely bypass all loyalty discount logic**, while public bookings have a fully implemented system. This creates an inconsistency where the same customer gets different pricing depending on how they book.
