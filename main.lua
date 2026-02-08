-- Example Main Script
-- This is an example script that will be loaded by the loader

print("=================================")
print("    Script Loaded Successfully    ")
print("=================================")
print("")

local Players = game:GetService("Players")
local LocalPlayer = Players.LocalPlayer

print("Welcome, " .. LocalPlayer.Name .. "!")
print("User ID: " .. LocalPlayer.UserId)
print("")

-- Main script functionality
local function mainScript()
    print("Main script is running...")
    
    -- Example 1: Player info
    print("Display Name: " .. LocalPlayer.DisplayName)
    print("Account Age: " .. LocalPlayer.AccountAge .. " days")
    
    -- Example 2: Simple notification
    game:GetService("StarterGui"):SetCore("SendNotification", {
        Title = "Script Loaded!";
        Text = "Welcome " .. LocalPlayer.Name;
        Duration = 5;
    })
    
    -- Example 3: Print game info
    print("")
    print("Game: " .. game:GetService("MarketplaceService"):GetProductInfo(game.PlaceId).Name)
    print("Place ID: " .. game.PlaceId)
    
    -- Your custom functionality goes here
    -- Example: ESP, Auto-farm, GUI, etc.
    
    print("")
    print("All features loaded successfully!")
end

-- Execute with error handling
local success, error = pcall(mainScript)

if not success then
    warn("Error occurred:", error)
else
    print("")
    print("✅ Script executed successfully!")
end

print("=================================")
