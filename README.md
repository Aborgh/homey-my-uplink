# Nibe MyUplink Homey App ✨

Transform your home's climate control with the Nibe MyUplink integration for Homey. This app connects your Nibe heat pump system to Homey's smart home ecosystem, giving you complete control over your indoor climate while helping you maintain energy efficiency.

## Features 🌟
* Real-time monitoring of system temperatures, energy usage, and performance metrics
* Smart temperature control with adjustable heating curves and operational modes
* One-touch comfort boost for ventilation and hot water
* Fireplace mode for S-series with ventilation (e.g. S735): lowers the ventilation for a while when you light the wood stove
* Energy optimization through detailed performance insights
* Seamless integration with Homey's automation capabilities

Compatible with all MyUplink-connected Nibe heat pump systems.

## Supported models 🔥
Each model has its own driver with parameters for that model:

* **F-series:** F1145, F1245, F1155, F1255, F1345, F1355, F370, F470, F730, F750
* **F-series controllers:** SMO 20, SMO 40, VVM 225, VVM 310, VVM 320, VVM 325, VVM 500
* **S-series:** S1155, S1255, S1156, S1256, S735
* **S-series controllers:** SMO S40, VVM S320, VVM S325, VVM S500

Outdoor units such as F2040, F2120 and S2125 are added through their indoor controller.
The older generic "F-series" and "S-series" drivers keep working for existing devices, but can no longer be paired.

### Adding a model
1. Add the model's myUplink parameter IDs to `lib/models.mjs`, keyed by the driver ID.
2. Copy a driver folder in `drivers/` and rename it to that driver ID (the ID must match the product name, e.g. `vvm-s320` for "VVM S320"). F-generation controllers get an `f-` prefix (e.g. `f-smo20`) so F and S drivers stay grouped.