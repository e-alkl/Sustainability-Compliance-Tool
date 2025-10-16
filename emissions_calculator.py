# =========================================================
# File: emissions_calculator.py
# Function: Core Data Engine, Factor Definitions, and Scenario Simulation
# Note: All data provided here is simulated for demonstration purposes.
# =========================================================
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

# --- 1. Emission Factor Definitions (SB 253 Scope 1, 2, 3 Categories) ---

# Dictionary structure: {Category_ID: {scope, unit, factor, description}}
EMISSION_FACTORS = {
    # Scope 1 (Direct Emissions)
    'S1_Fleet_Fuel_Diesel': {'scope': 1, 'unit': 'Liters', 'factor': 2.68, 'description': '車隊燃料 - 柴油'},
    'S1_Natural_Gas': {'scope': 1, 'unit': 'm3', 'factor': 1.89, 'description': '建築物燃燒 - 天然氣'},
    'S1_Refrigerant_Leak': {'scope': 1, 'unit': 'kg', 'factor': 675.0, 'description': '冷媒逸散 (R-410A模擬)'},

    # Scope 2 (Indirect from Energy)
    'S2_Purchased_Elec': {'scope': 2, 'unit': 'kWh', 'factor': 0.42, 'description': '外購電力 (美國電網平均)'},
    'S2_Purchased_Steam': {'scope': 2, 'unit': 'MWh', 'factor': 120.0, 'description': '外購蒸汽'},

    # Scope 3 (Value Chain - Simulated Key Categories)
    'S3_Cat1_Purchased_Goods': {'scope': 3, 'unit': 'USD', 'factor': 0.0005, 'description': '類別 1: 採購商品與服務 (按支出計算)'},
    'S3_Cat4_Upstream_Transp': {'scope': 3, 'unit': 'tonne-km', 'factor': 0.012, 'description': '類別 4: 上游運輸與配送'},
    'S3_Cat5_Waste_Disposal': {'scope': 3, 'unit': 'kg', 'factor': 0.25, 'description': '類別 5: 營運產生廢棄物'},
    'S3_Cat6_Business_Travel': {'scope': 3, 'unit': 'km', 'factor': 0.15, 'description': '類別 6: 商務差旅 (飛機/汽車)'},
    'S3_Cat7_Employee_Commuting': {'scope': 3, 'unit': 'person-km', 'factor': 0.10, 'description': '類別 7: 員工通勤'},
}

def get_emission_factor_options():
    """Returns a list of all emission factor category IDs."""
    return list(EMISSION_FACTORS.keys())

# --- 2. Mock Data Generation and Loading ---

def load_all_data():
    """
    Generates and returns all simulated dashboard data.
    """
    
    # 2.1 Generate Simulated Activity Data
    data = []
    # Generate 12 months of mock data
    start_date = datetime(2024, 1, 1)
    for i in range(300):
        date = start_date + timedelta(days=i)
        
        # Scope 1
        data.append({'Date': date, 'Category': 'S1_Fleet_Fuel_Diesel', 'ActivityUnit': np.random.uniform(500, 1500), 'Unit': 'Liters', 'industry': 'Transportation'})
        data.append({'Date': date, 'Category': 'S1_Natural_Gas', 'ActivityUnit': np.random.uniform(100, 300), 'Unit': 'm3', 'industry': 'Real Estate'})
        data.append({'Date': date, 'Category': 'S1_Refrigerant_Leak', 'ActivityUnit': np.random.uniform(0.1, 0.5), 'Unit': 'kg', 'industry': 'Tech'})

        # Scope 2
        data.append({'Date': date, 'Category': 'S2_Purchased_Elec', 'ActivityUnit': np.random.uniform(50000, 150000), 'Unit': 'kWh', 'industry': 'Tech'})
        data.append({'Date': date, 'Category': 'S2_Purchased_Steam', 'ActivityUnit': np.random.uniform(10, 50), 'Unit': 'MWh', 'industry': 'Manufacturing'})

        # Scope 3
        data.append({'Date': date, 'Category': 'S3_Cat1_Purchased_Goods', 'ActivityUnit': np.random.uniform(100000, 500000), 'Unit': 'USD', 'industry': 'F&B'})
        data.append({'Date': date, 'Category': 'S3_Cat4_Upstream_Transp', 'ActivityUnit': np.random.uniform(50000, 100000), 'Unit': 'tonne-km', 'industry': 'Transportation'})
        data.append({'Date': date, 'Category': 'S3_Cat5_Waste_Disposal', 'ActivityUnit': np.random.uniform(1000, 3000), 'Unit': 'kg', 'industry': 'F&B'})
        data.append({'Date': date, 'Category': 'S3_Cat6_Business_Travel', 'ActivityUnit': np.random.uniform(5000, 15000), 'Unit': 'km', 'industry': 'Tech'})
        data.append({'Date': date, 'Category': 'S3_Cat7_Employee_Commuting', 'ActivityUnit': np.random.uniform(10000, 30000), 'Unit': 'person-km', 'industry': 'Real Estate'})

    df = pd.DataFrame(data)

    # 2.2 Calculate Emissions
    df['scope'] = df['Category'].apply(lambda x: EMISSION_FACTORS[x]['scope'])
    df['factor'] = df['Category'].apply(lambda x: EMISSION_FACTORS[x]['factor'])
    
    # Calculate CO2e in kg, then convert to tonnes
    df['CO2e_kg'] = df['ActivityUnit'] * df['factor']
    df['CO2e_tonne'] = df['CO2e_kg'] / 1000.0

    # 2.3 Aggregate Summaries
    scope_summary = df.groupby('scope')['CO2e_tonne'].sum()
    industry_summary = df.groupby('Category')['CO2e_tonne'].sum().sort_values(ascending=False)
    
    # Simulate monthly emissions for trend chart
    df['Month'] = df['Date'].dt.to_period('M')
    monthly_emissions = df.groupby('Month')['CO2e_tonne'].sum()

    # 2.4 Global Compliance & Non-Carbon Metrics
    total_emission = scope_summary.sum()
    baseline_emission = total_emission * 1.2 # Baseline is 20% higher than current
    
    compliance_status = {
        'Total_Emission_tonne': total_emission,
        'Baseline_tonne': baseline_emission,
        'SB253_Deadline': datetime.now().date() + timedelta(days=250),
        'Time_Left_days': (datetime.now().date() + timedelta(days=250) - datetime.now().date()).days,
        'S_G_Metrics': {
            'Target_Reduction_Percent': 0.30, # 30% reduction goal
            # Social Metrics (S)
            'S_Retention_Rate': 0.88, # 88% employee retention
            'S_SupplyChain_Audit_Coverage': 0.65, # 65% audit coverage
            'S_Management_Diversity': 0.45, # 45% diversity
            # Governance Metrics (G)
            'G_Board_Oversight_Frequency': 4, # Board oversight 4 times/year
            'G_ESG_Incentive_Percent': 0.75, # 75% of executive compensation linked to ESG
        }
    }
    
    non_carbon_metrics = {
        'E_MFG_Water_Consumption': np.random.uniform(50000, 100000), # m3
        'Water_Intensity_Target': 0.5,
        'FB_Waste_Diversion_Target': 0.70,
        'RE_EUI_Target': 150,
    }

    return df, scope_summary, industry_summary, monthly_emissions, non_carbon_metrics, compliance_status

# --- 3. Scenario Modeling Function ---

def simulate_carbon_reduction_scenario(current_emission_tonne: float, reduction_percent: float, implementation_cost_USD: float, carbon_price_per_tonne: float):
    """
    Simulates the financial and climate impact of a reduction project.
    This fulfills the Scenario Modeler functionality in Tab 1 (SB 261).
    """
    
    # Calculate the reduction impact
    tonnes_reduced = current_emission_tonne * reduction_percent
    new_emissions_tonne = current_emission_tonne - tonnes_reduced
    
    # Calculate the potential financial savings (avoided costs from future carbon taxes/fees)
    potential_savings_usd = tonnes_reduced * carbon_price_per_tonne
    
    # Calculate Return on Investment (ROI) - using 5 years of savings as a simple proxy
    investment_timeframe_years = 5
    total_savings_over_time = potential_savings_usd * investment_timeframe_years
    
    if implementation_cost_USD == 0:
        roi_percent = float('inf')
    else:
        roi = (total_savings_over_time - implementation_cost_USD) / implementation_cost_USD
        roi_percent = roi * 100
        
    return {
        'New_Emissions_tonne': new_emissions_tonne,
        'Tonnes_Reduced': tonnes_reduced,
        'Implementation_Cost_USD': implementation_cost_USD,
        'Potential_Savings_USD': potential_savings_usd,
        'ROI_percent': roi_percent
    }
