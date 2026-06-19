# Troubleshooting Blank Screen

If you see a blank white screen, follow these steps:

## 1. Check Browser Console
- Press **F12** or right-click → **Inspect**
- Go to the **Console** tab
- Look for any **red error messages**
- Share those errors

## 2. Verify Dev Server is Running
```bash
cd frontend
npm run dev
```

You should see:
```
  VITE v7.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

## 3. Check Network Tab
- Open browser DevTools (F12)
- Go to **Network** tab
- Refresh the page
- Look for any failed requests (red status codes)

## 4. Common Issues

### Issue: "Cannot find module" errors
**Solution:** Run `npm install` in the frontend directory

### Issue: CORS errors
**Solution:** Make sure your backend is running and CORS is enabled

### Issue: "moment is not defined"
**Solution:** The dependencies should be installed. Try:
```bash
cd frontend
npm install moment react-big-calendar
```

### Issue: White screen with no errors
**Solution:** Check if the root element exists in index.html:
```html
<div id="root"></div>
```

## 5. Test with Simple Component

If the full app doesn't work, try this test:

1. Temporarily replace `src/App.tsx` content with:
```tsx
function App() {
  return (
    <div style={{ padding: '2rem', background: '#000', color: '#fff' }}>
      <h1>✂️ Raw Chisel Test</h1>
      <p>If you see this, React is working!</p>
    </div>
  );
}
export default App;
```

2. If this works, the issue is in one of the components
3. If this doesn't work, there's a build/configuration issue

