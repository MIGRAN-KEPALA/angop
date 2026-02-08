-- Test Client Script
-- Use this in Roblox executor to test the loader

local API_URL = "https://your-app.vercel.app"  -- Change this!
local SCRIPT_ID = "main"

print("=================================")
print("  Lua Script Loader - Test Client")
print("=================================")
print("")
print("API URL: " .. API_URL)
print("Script ID: " .. SCRIPT_ID)
print("")

-- Method 1: Simple one-liner (recommended)
print("[Method 1] Simple loader...")
loadstring(game:HttpGet(API_URL))()

--[[
-- Method 2: With script ID
print("[Method 2] Loader with script ID...")
loadstring(game:HttpGet(API_URL .. "?id=" .. SCRIPT_ID))()

-- Method 3: Advanced with error handling
print("[Method 3] Advanced loader with error handling...")
local success, result = pcall(function()
    local loaderCode = game:HttpGet(API_URL)
    local loaderFunc = loadstring(loaderCode)
    
    if loaderFunc then
        loaderFunc()
    else
        error("Failed to load loader code")
    end
end)

if success then
    print("✅ Script loaded successfully!")
else
    warn("❌ Error loading script:", result)
end
]]
