# Quick Testing Guide

## 🚀 Start Testing in 3 Steps

### Step 1: Start Backend (Terminal 1)
```bash
cd /Applications/A_B_TAXI/backend
node server.js
```
✅ Backend running on http://127.0.0.1:3000

---

### Step 2: Start Mobile App (Terminal 2)
```bash
cd /Applications/A_B_TAXI/mobile/passenger-app
npm start
# Then press 'a' for Android or 'i' for iOS
```

---

### Step 3: Test Features

#### 📱 Authentication Flow
1. Open app → Should show Login screen
2. Enter credentials:
   - Email: `test@example.com`
   - Password: `password`
3. Click **Sign In**
4. ✅ Should authenticate and navigate to Home

#### 📍 Location & Booking
1. Grant location permission when prompted
2. ✅ Should show current location on map
3. Tap **Where to?** to enter destination
4. ✅ Should show route with distance/time
5. Select passengers, bags, wheelchair, etc.
6. Tap **View Companies**
7. ✅ Should show real pricing from multiple companies
8. Select a company
9. Tap **Confirm Ride**
10. ✅ Should create ride and connect to Socket.IO

#### 🚗 Live Ride Tracking
1. After booking → Navigate to Ride Tracking
2. ✅ Should see driver location updating in real-time
3. ✅ Should receive status updates (accepted, arriving, etc.)
4. Try cancelling the ride
5. ✅ Should show cancellation dialog

#### 💰 Wallet
1. Navigate to **Wallet** screen
2. ✅ Should show real balance from backend
3. ✅ Should show recent transactions
4. Tap **Add Money**
5. Enter amount (e.g., 50)
6. ✅ Should update balance

#### 👤 Profile
1. Navigate to **Profile** screen
2. ✅ Should show real user data from backend
3. Tap **Logout**
4. ✅ Should disconnect socket and return to login

---

## 🧪 Test Scenarios

### ✅ Happy Path
- [x] Login with valid credentials
- [x] Get current location
- [x] Book a ride
- [x] Track ride in real-time
- [x] Add money to wallet
- [x] View profile
- [x] Logout

### ⚠️ Error Scenarios
- [ ] Login with invalid credentials → Should show error
- [ ] Deny location permission → Should show error message
- [ ] Network error during booking → Should show retry option
- [ ] Socket disconnect → Should auto-reconnect
- [ ] Backend down → Should show offline mode message

### 🔄 Edge Cases
- [ ] Background the app during ride → Should maintain connection
- [ ] Kill backend during ride → Should handle gracefully
- [ ] Multiple rapid bookings → Should prevent duplicates
- [ ] Low battery mode → Should reduce location updates

---

## 📊 What to Check

### Backend Logs
Watch for these messages:
```
✅ New socket connection: socket-id-xxx
✅ User authenticated: user-id-xxx
✅ Ride created: ride-id-xxx
✅ Driver location updated
✅ Ride status changed
```

### App Console
Watch for these messages:
```
✅ Location retrieved: {lat, lng}
✅ Route fetched: distance, duration
✅ Socket connected
✅ Joined ride room: ride-id-xxx
✅ Driver location update received
✅ Ride status changed: accepted
```

### Network Tab (React Native Debugger)
Watch for these requests:
```
POST /api/auth/login → 200 OK
GET /api/users/profile → 200 OK
POST /api/rides/create → 201 Created
GET /api/wallet/balance → 200 OK
Socket.IO handshake → Connected
```

---

## 🐛 Common Issues & Solutions

### Issue 1: Location Permission Denied
**Solution:** Go to device Settings → Apps → Passenger App → Permissions → Enable Location

### Issue 2: Backend Not Running
**Error:** `Network Error` or `ECONNREFUSED`
**Solution:** Start backend server: `cd backend && node server.js`

### Issue 3: Socket Not Connecting
**Check:**
1. Backend running?
2. Socket.IO enabled on backend?
3. Check backend logs for socket connection

### Issue 4: Google Maps Not Showing
**Check:**
1. Google Maps API key valid?
2. API key has Directions API enabled?
3. Check network requests

### Issue 5: App Crashes on Login
**Check:**
1. Backend /api/auth/login endpoint working?
2. Check app logs for error
3. Verify token format

---

## ✅ Success Criteria

### Must Work
- ✅ Login/Logout
- ✅ Get current location
- ✅ Book a ride
- ✅ Real-time driver tracking
- ✅ View wallet balance
- ✅ View profile

### Should Work
- ✅ Multi-company pricing
- ✅ Ride history
- ✅ Add money to wallet
- ✅ Notification handling
- ✅ Error messages

### Nice to Have
- ⏳ Skeleton screens
- ⏳ Pull-to-refresh
- ⏳ Offline mode
- ⏳ Analytics tracking

---

## 📝 Test Checklist

### Before Testing
- [ ] Backend server running
- [ ] MongoDB running (if required)
- [ ] PostgreSQL running
- [ ] Redis running (if required)
- [ ] Environment variables set
- [ ] Google Maps API key configured

### During Testing
- [ ] Login works
- [ ] Location permission granted
- [ ] Map loads correctly
- [ ] Route calculation works
- [ ] Company pricing loads
- [ ] Ride creation succeeds
- [ ] Socket.IO connects
- [ ] Real-time updates work
- [ ] Wallet loads balance
- [ ] Profile shows user data
- [ ] Logout clears data

### After Testing
- [ ] No memory leaks
- [ ] No console errors
- [ ] No crashes
- [ ] Performance acceptable
- [ ] UI responsive

---

## 🎯 Performance Targets

- **App Launch:** < 3 seconds
- **Login:** < 2 seconds
- **Location Fetch:** < 5 seconds
- **Route Calculation:** < 3 seconds
- **Ride Creation:** < 2 seconds
- **Socket Connection:** < 1 second
- **Real-time Update Latency:** < 500ms

---

## 📞 Need Help?

### Documentation
- **Backend Integration:** `BACKEND_INTEGRATION_COMPLETE.md`
- **Service Reference:** `SERVICES_QUICK_REFERENCE.md`
- **Code Examples:** `INTEGRATION_GUIDE.js`
- **UI Integration:** `UI_INTEGRATION_COMPLETE.md`

### Debugging
1. Enable React Native Debugger
2. Check backend logs
3. Check app console
4. Use network inspector
5. Check database records

---

## 🚀 Ready to Test!

Your app is now fully integrated with the backend. Follow this guide to test all features systematically.

**Happy Testing! 🎉**
