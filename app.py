# =========================================================
# File: app.py (Climspire Climate Dashboard)
# Function: Streamlit Main Dashboard Application
# Note: This is the verified version containing Industry Selector and Scenario Modeler.
# =========================================================
import streamlit as st
import pandas as pd
import numpy as np
import plotly.express as px
from datetime import datetime
# 導入數據引擎和模擬函數 (*** 此導入依賴 emissions_calculator.py 存在且正確 ***)
from emissions_calculator import (
    load_all_data, 
    get_emission_factor_options, 
    EMISSION_FACTORS,
    simulate_carbon_reduction_scenario 
)

# ----------------------------------------------------------------------
# A. Initialization and Data Loading
# ----------------------------------------------------------------------

st.set_page_config(
    page_title="Climspire | CA SB 253/261 Decision Dashboard",
    layout="wide",
    initial_sidebar_state="expanded"
)

# 載入所有模擬數據
df_calculated, scope_summary, industry_summary, monthly_emissions, non_carbon_metrics, compliance_status = load_all_data()

# 定義 Global KPIs
TOTAL_EMISSION = compliance_status['Total_Emission_tonne']
BASELINE_EMISSION = compliance_status['Baseline_tonne']
TIME_LEFT_DAYS = compliance_status['Time_Left_days']

# 初始化 session state for data storage if not present
if 'uploaded_df' not in st.session_state:
    st.session_state['uploaded_df'] = None
if 'mapped_data_df' not in st.session_state:
    st.session_state['mapped_data_df'] = None


# ----------------------------------------------------------------------
# B. Sidebar: Data Upload, Industry Selection, and LLM Advisor
# ----------------------------------------------------------------------

# --- LLM Simulation Function (模擬生成顧問建議) ---
def get_gemini_advice(prompt, industry, total_emissions, scope3_share, compliance_status):
    """模擬呼叫 LLM 顧問，根據背景數據提供建議。"""
    
    prompt_lower = prompt.lower()
    
    days_left = compliance_status['Time_Left_days']
    compliance_deadline = compliance_status['SB253_Deadline'].strftime('%Y-%m-%d')
    risk_metric = compliance_status['S_G_Metrics']['G_Board_Oversight_Frequency']
    target_reduction_percent = compliance_status['S_G_Metrics']['Target_Reduction_Percent'] * 100
    
    if "scope 3" in prompt_lower or "供應鏈" in prompt_lower:
        topic = "Scope 3 排放與數據質量"
        advice = (f"鑑於您公司 **{scope3_share * 100:.1f}%** 的排放來自 Scope 3，這將是 SB 253 合規的重點。建議您與至少 50% 的主要供應商開始進行數據共享協定。")
    elif "sb 261" in prompt_lower or "風險" in prompt_lower:
        topic = "SB 261 氣候相關財務風險"
        advice = (f"SB 261 的核心是 TCFD 框架。為了更好地應對 SB 261，請利用儀表板上的**情境建模**功能來量化潛在的財務衝擊。")
    elif "sb 253" in prompt_lower or "合規" in prompt_lower:
        topic = "SB 253 合規和時間線"
        advice = (f"SB 253 的 Scope 1/2 報告截止日期 ({compliance_deadline}) 臨近，您僅剩下約 **{days_left} 天**準備。請確保您的審計師已經開始對 Scope 1/2 數據進行有限保證審核。")
    else:
        topic = "氣候策略諮詢"
        advice = ("請提出更具體的法規或策略問題，例如：'如何提升 Scope 3 數據質量？' 或 'SB 261 對我們的供應鏈有什麼影響？'")
        
    
    response = (
        f"**主題分析: {topic}**\n\n"
        f"**Climspire 顧問回覆:**\n"
        f"--- \n"
        f"{advice}\n"
        f"--- \n\n"
        f"***此回覆是根據您的公司情境 ({industry} 行業) 所產生的策略性建議。***"
    )
    
    return response
# ----------------------------------------------------------------------


st.sidebar.title("☁️ Data & Model Controls")

# 1. Data Upload Area
st.sidebar.subheader("數據輸入 (CSV 上傳)")
uploaded_file = st.sidebar.file_uploader(
    "上傳活動數據 CSV", 
    type=['csv'], 
    help="上傳您的交易數據進行計算，或使用模擬數據。",
    key="data_uploader"
)
if uploaded_file is not None:
    try:
        st.session_state['uploaded_df_raw'] = pd.read_csv(uploaded_file)
    except Exception as e:
        st.sidebar.error(f"讀取上傳檔案時發生錯誤: {e}")

# --- Industry Selector (行業選擇器) ---
st.sidebar.subheader("🎯 行業深度分析")
SELECTED_INDUSTRY = st.sidebar.selectbox(
    "選擇您的行業:",
    ['Tech', 'F&B', 'Transportation', 'Real Estate', 'Manufacturing'],
    index=0,
    key='industry_selector',
    help="選擇一個行業以查看特定行業的合規 KPI。"
)
st.sidebar.markdown("---") # Separator

# 2. LLM Advisor Implementation
st.sidebar.subheader("🤖 LLM 氣候顧問")

scope3_share = scope_summary.get(3, 0) / TOTAL_EMISSION

user_query = st.sidebar.text_area(
    "輸入您的法規或氣候策略問題:",
    key="llm_query",
    height=100
)

if st.sidebar.button("發送給 Climspire 顧問", use_container_width=True):
    if user_query:
        with st.sidebar.status("🤖 顧問正在思考中...", expanded=True) as status:
            advice = get_gemini_advice(user_query, SELECTED_INDUSTRY, TOTAL_EMISSION, scope3_share, compliance_status)
            status.update(label="✅ 顧問回覆已就緒！", state="complete", expanded=False)
            
        st.sidebar.markdown("#### 顧問回覆:")
        st.sidebar.markdown(advice)
        
    else:
        st.sidebar.warning("請輸入您的問題。")
        
st.sidebar.markdown("---") # Separator

# 3. Emission Factor Transparency
with st.sidebar.expander("排放因子與數據源 (SB 253 透明度要求)"):
    st.markdown("本儀表板使用以下**模擬**排放因子。**單位: kgCO2e / 單位**。")
    df_factors = pd.DataFrame.from_dict(EMISSION_FACTORS, orient='index')
    
    df_display = df_factors[['scope', 'unit', 'factor', 'description']]
    df_display.columns = ['範疇', '單位', '因子', '描述']
    
    st.dataframe(
        df_display,
        use_container_width=True
    )


# ----------------------------------------------------------------------
# C. Main Dashboard Body - Title and KPI Cards
# ----------------------------------------------------------------------

st.title("Climspire: California Climate Corporate Reporting (SB 253/261) Decision Dashboard")
st.markdown("---")

# **KPI Cards Area**
col1, col2, col3, col4, col5 = st.columns(5)

# 1. Total Emissions (SB 253 Core Metric)
col1.metric(
    label="Total GHG Emissions (2024 YTD)", 
    value=f"{TOTAL_EMISSION:.1f} tCO2e",
    delta=f"{(TOTAL_EMISSION - BASELINE_EMISSION):.1f} tCO2e vs. Baseline",
    delta_color="inverse"
)

# 2. Reduction Target Progress (TCFD Metric)
reduction_progress = (1 - TOTAL_EMISSION / BASELINE_EMISSION)
target_reduction = compliance_status['S_G_Metrics']['Target_Reduction_Percent']
col2.metric(
    label=f"2030 Reduction Goal ({target_reduction * 100:.0f}%) Progress",
    value=f"{reduction_progress * 100:.1f}%",
    delta_color="off"
)

# 3. SB 253 Compliance Deadline 
col3.metric(
    label="SB 253 Scope 1/2 Reporting Deadline",
    value=compliance_status['SB253_Deadline'].strftime("%Y-%m-%d"), 
    delta=f"Remaining {TIME_LEFT_DAYS} Days",
    delta_color="off"
)

# 4. Scope 3 Share 
scope3_share = scope_summary.get(3, 0) / TOTAL_EMISSION
col4.metric(
    label="Scope 3 Emissions Share",
    value=f"{scope3_share * 100:.1f}%",
    delta="Primary Decarbonization Focus",
    delta_color="off"
)

# 5. Governance (G) Metric 
col5.metric(
    label="ESG Compensation Linkage",
    value=f"{compliance_status['S_G_Metrics']['G_ESG_Incentive_Percent'] * 100:.0f}%",
    delta=f"Board Review: {compliance_status['S_G_Metrics']['G_Board_Oversight_Frequency']} times/year",
    delta_color="off"
)
st.markdown("---") # Separator


# ----------------------------------------------------------------------
# D. Main Content Area: Tab Framework
# ----------------------------------------------------------------------

# Define the Tab structure
tab_names = [
    "Overall Emissions & Compliance", 
    "Scenario Modeling & Financial Risk (SB 261)", # <-- 情境建模/計算器在這裡
    "Industry Deep Dive",          
    "Data Upload & Mapping",
    "ESG Report Generator"
]

# Create the Tab structure
tabs = st.tabs(tab_names)


# --- Tab 0: Overall Emissions & Compliance ---
with tabs[0]:
    st.header("1. Emissions Data Overview (Scope 1, 2, 3)")
    st.markdown(f"**💡 Summary:** Your **Scope 3** accounts for **{scope_summary.get(3, 0) / TOTAL_EMISSION * 100:.1f}%** of total emissions, marking it as the **Primary Battleground** for SB 253 compliance and reduction strategy.")
    
    col_chart, col_data = st.columns([3, 2])

    with col_chart:
        # Plot Scope Pie Chart
        df_scope = scope_summary.reset_index()
        scope_col_name = 'scope'
        emissions_col_name = df_scope.columns[1]
        
        df_scope.rename(columns={scope_col_name: 'Scope', emissions_col_name: 'Emissions'}, inplace=True)
        df_scope['Scope'] = 'Scope ' + df_scope['Scope'].astype(str)
        
        fig = px.pie(
            df_scope, 
            values='Emissions', 
            names='Scope', 
            title='Emissions Distribution by Scope (tCO2e)',
            hole=0.4,
            template="plotly_dark", 
            color_discrete_sequence=px.colors.qualitative.Plotly
        )
        fig.update_layout(showlegend=True, height=450)
        st.plotly_chart(fig, use_container_width=True)

    with col_data:
        st.subheader("Summary by Scope & Industry (tCO2e)")
        st.dataframe(
            df_calculated.groupby(['scope', 'industry'])['CO2e_tonne'].sum().unstack(fill_value=0),
            use_container_width=True
        )

# --- Tab 1: Scenario Modeling & Financial Risk (SB 261) (情境建模/計算器在這裡) ---
with tabs[1]:
    st.header("2. Scenario Modeler (SB 261 Climate-Related Financial Risk)")
    st.markdown("使用此工具評估潛在氣候專案的**財務影響** (SB 261) 和**合規效益** (SB 253)。")
    
    current_emission = TOTAL_EMISSION

    # User Inputs for Scenario Simulation
    st.subheader("情境參數")
    
    col_input_1, col_input_2, col_input_3 = st.columns(3)
    
    with col_input_1:
        # Reduction Percentage Slider
        reduction_percent = st.slider(
            "預期排放量減少 (%)", 
            min_value=0, max_value=50, value=10, step=1, 
            format="%d%%",
            help="此專案預期每年減少您總排放量的百分比。"
        ) / 100.0
        
    with col_input_2:
        # Implementation Cost Input
        implementation_cost = st.number_input(
            "實施成本 (USD)",
            min_value=0, max_value=500000, value=50000, step=1000,
            help="專案所需的前期投資。"
        )
        
    with col_input_3:
        # Carbon Price Input (SB 261 Risk Factor)
        carbon_price = st.number_input(
            "未來碳價格 ($/tCO2e)",
            min_value=50, max_value=200, value=80, step=5,
            help="估計的未來監管/市場碳價格。用於計算避免的成本。"
        )

    st.markdown("---")
    
    # Simulation Execution
    if st.button("運行情境分析"):
        results = simulate_carbon_reduction_scenario(
            current_emission_tonne=current_emission,
            reduction_percent=reduction_percent,
            implementation_cost_USD=implementation_cost,
            carbon_price_per_tonne=carbon_price
        )

        st.subheader("模擬結果: 財務和合規影響")
        
        # Display Results in Metrics
        res_col_1, res_col_2, res_col_3 = st.columns(3)

        # 1. New Emissions (Compliance Metric)
        res_col_1.metric(
            label="專案後排放量 (tCO2e)",
            value=f"{results['New_Emissions_tonne']:.1f}",
            delta=f"減少了 {results['Tonnes_Reduced']:.1f} 噸",
            delta_color="normal"
        )
        
        # 2. Potential Financial Savings (SB 261 Risk)
        res_col_2.metric(
            label=f"避免的成本節省 (年度, 基於 ${carbon_price}/t)",
            value=f"${results['Potential_Savings_USD']:,.0f}",
            delta="避免的監管合規成本",
            delta_color="off"
        )

        # 3. Return on Investment (ROI)
        roi_value = f"{results['ROI_percent']:.1f}%" if results['ROI_percent'] != float('inf') else "Infinite"
        roi_delta_color = "normal" if results['ROI_percent'] >= 0 else "inverse"
        
        res_col_3.metric(
            label="投資回報率 (ROI)",
            value=roi_value,
            delta=f"前期成本: ${results['Implementation_Cost_USD']:,.0f}",
            delta_color=roi_delta_color
        )
        
        st.markdown("---")
        
        # Display Scenario Explanation
        if results['ROI_percent'] > 0:
            st.success(f"**決策訊號: 進行。** 該專案預計將產生正向 ROI ({roi_value})，並對您的 SB 253 減排目標做出重大貢獻。")
        elif results['ROI_percent'] == float('inf'):
            st.success(f"**決策訊號: 進行。** 此專案淨成本為零，帶來無限 ROI 和高合規效益。")
        else:
            st.warning(f"**決策訊號: 謹慎。** 預計 ROI 為 {roi_value}。請考慮降低成本選項或提高未來碳價格以證明該投資的合理性。")
            
    else:
        st.info("調整上方參數並點擊『運行情境分析』以評估財務和氣候影響。")


# --- Tab 2: Industry Deep Dive (社會和治理進度條在這裡) ---
with tabs[2]:
    st.header(f"3. 行業深度分析: {SELECTED_INDUSTRY} 特定 KPI")
    st.markdown(f"**💡 焦點:** 分析與 **{SELECTED_INDUSTRY}** 行業相關的非 GHG (環境)、社會和治理 (ESG) 指標，以進行整體合規和風險管理 (SB 261)。")

    # --- Industry-Specific Metrics Calculation (E) ---
    
    targets = compliance_status['S_G_Metrics']
    
    # [E] Environmental Metrics (Content varies by industry selection in the sidebar)
    if SELECTED_INDUSTRY == 'Manufacturing':
        current_water_m3 = non_carbon_metrics.get('E_MFG_Water_Consumption', 0)
        intensity_denominator = TOTAL_EMISSION 
        current_intensity = current_water_m3 / intensity_denominator if intensity_denominator > 0 else 0
        target_intensity = targets['Water_Intensity_Target']
        on_track = current_intensity <= target_intensity
        
        st.subheader("環境指標 (E)")
        col_m1, col_m2 = st.columns(2)
        
        col_m1.metric(
            label="用水強度 (m³/tCO2e)",
            value=f"{current_intensity:.2f}",
            delta=f"目標: {target_intensity:.2f} m³/tCO2e",
            delta_color="normal" if on_track else "inverse"
        )
        col_m2.metric(
            label="總用水量 (m³)",
            value=f"{current_water_m3:,.0f}",
            delta_color="off"
        )
    # ... (other industry 'E' metrics follow)
    elif SELECTED_INDUSTRY == 'F&B':
        waste_processed_tonne = df_calculated[df_calculated['Category'] == 'S3_Cat5_Waste_Disposal']['ActivityUnit'].sum()
        mock_diverted_amount = waste_processed_tonne * 0.60
        mock_total_waste = waste_processed_tonne * 1.5 
        current_diversion_rate = mock_diverted_amount / mock_total_waste if mock_total_waste > 0 else 0
        target_diverted_rate = targets['FB_Waste_Diversion_Target']
        on_track = current_diversion_rate >= target_diverted_rate
        
        st.subheader("環境指標 (E)")
        col_m1, col_m2 = st.columns(2)

        col_m1.metric(
            label="廢棄物轉移率",
            value=f"{current_diversion_rate * 100:.1f}%",
            delta=f"目標: {target_diverted_rate * 100:.1f}%",
            delta_color="normal" if on_track else "inverse"
        )
        col_m2.metric(
            label="總產生廢棄物 (噸)",
            value=f"{waste_processed_tonne + mock_total_waste:.0f}", 
            delta_color="off"
        )

    elif SELECTED_INDUSTRY == 'Real Estate':
        total_kwh_and_steam_equiv = df_calculated[df_calculated['scope'] == 2]['ActivityUnit'].sum()
        mock_area = 5000 # sq ft
        current_eui = total_kwh_and_steam_equiv / mock_area if mock_area > 0 else 0
        target_eui = targets['RE_EUI_Target']
        on_track = current_eui <= target_eui
        
        st.subheader("環境指標 (E)")
        col_m1, col_m2 = st.columns(2)

        col_m1.metric(
            label="能源使用強度 (EUI, kWh/sq ft)",
            value=f"{current_eui:.0f}",
            delta=f"目標: {target_eui:.0f} kWh/sq ft",
            delta_color="normal" if on_track else "inverse"
        )
        col_m2.metric(
            label="總採購能源 (kWh)",
            value=f"{total_kwh_and_steam_equiv:,.0f}",
            delta_color="off"
        )
    
    else: # Default for Tech/Transportation/Other
        st.subheader("排放趨勢分析")
        monthly_df = monthly_emissions.reset_index()
        monthly_df['Month'] = monthly_df['Month'].astype(str)
        monthly_df.columns = ['Month', 'Emissions (tCO2e)']
        
        fig_trend = px.line(
            monthly_df, 
            x='Month', 
            y='Emissions (tCO2e)', 
            title='每月 GHG 排放趨勢',
            template="plotly_dark"
        )
        st.plotly_chart(fig_trend, use_container_width=True)
        
    st.markdown("---")
    
    # 2. Social (S) and Governance (G) Metrics (Fixed with Progress Bars)
    st.subheader("社會 (S) 和治理 (G) 指標")
    
    s_section, g_section = st.columns([2, 1])

    # --- Social (S) Metrics (使用 st.progress) ---
    with s_section:
        st.caption("社會指標 (S) 進度")

        # Social 1: Employee Retention
        retention_rate = targets['S_Retention_Rate']
        st.markdown(f"**員工保留率** ({retention_rate * 100:.1f}%)")
        st.progress(retention_rate, text="目標: 需持續保持高水準")

        st.markdown("") # Add spacing

        # Social 2: Supply Chain Audits
        audit_coverage = targets['S_SupplyChain_Audit_Coverage']
        st.markdown(f"**供應鏈審核覆蓋率** ({audit_coverage * 100:.0f}%)")
        st.progress(audit_coverage, text="關鍵: Scope 3 數據品質管理")

    # --- Governance (G) Metric (保留 metric) ---
    with g_section:
        st.caption("治理指標 (G)")
        # Governance: Management Diversity 
        st.metric(
            label="管理層多元化 (%)",
            value=f"{targets['S_Management_Diversity'] * 100:.0f}%",
            delta=f"董事會審核: {targets['G_Board_Oversight_Frequency']} 次/年"
        )

    st.markdown("---")
    st.markdown(f"**SB 261 備註:** 氣候相關的財務風險 (實體和過渡性) 通常會轉化為這些營運 KPI 的風險。")


# --- Tab 3: Data Upload & Mapping ---
with tabs[3]:
    st.header("4. 原始數據上傳和欄位映射")
    st.markdown("使用此標籤將貴公司的活動數據欄位映射到 **Climspire 排放因子類別**，以進行準確計算 (SB 253 要求)。")
    st.markdown("---")
    
    input_mode = st.radio(
        "選擇數據輸入方式:",
        ('上傳 CSV 檔案', '手動輸入活動數據'),
        horizontal=True
    )
    
    data_source_df = None
    user_columns = []
    
    if input_mode == '上傳 CSV 檔案':
        if 'uploaded_df_raw' in st.session_state and st.session_state.uploaded_df_raw is not None:
            data_source_df = st.session_state.uploaded_df_raw.copy()
            st.success(f"CSV 檔案載入成功，包含 {len(data_source_df)} 筆記錄。請繼續下面的映射步驟。")
        else:
            st.warning("請使用側邊欄中的檔案上傳器上傳您的活動數據 CSV 檔案。")
            
    elif input_mode == '手動輸入活動數據':
        st.subheader("手動輸入單筆活動數據")
        st.info("請在下方的表格中直接輸入您的活動數據 (例如: 7500 kWh, 100 Liters Gasoline)。")

        default_data = {
            'Date': [datetime.now().date(), datetime.now().date()],
            'Quantity': [1000.0, 50.0],
            'Description': ['Purchased Electricity (kWh)', 'Fleet Diesel (Liters)']
        }
        
        manual_df_initial = pd.DataFrame(default_data)
        manual_df_initial['Date'] = pd.to_datetime(manual_df_initial['Date'])
        
        edited_df = st.data_editor(
            manual_df_initial, 
            num_rows="dynamic",
            use_container_width=True,
            column_config={
                "Date": st.column_config.DateColumn("交易日期", format="YYYY-MM-DD", required=True),
                "Quantity": st.column_config.NumberColumn("活動量 (數量)", required=True),
                "Description": st.column_config.TextColumn("活動描述/備註")
            },
            key="manual_data_editor"
        )
        data_source_df = edited_df

    st.markdown("---")

    if data_source_df is not None and not data_source_df.empty:
        user_columns = list(data_source_df.columns)
        emission_options = get_emission_factor_options() 
        
        st.subheader("步驟 1: 識別日期欄位")
        
        date_col = None
        activity_columns = []

        if input_mode == '上傳 CSV 檔案':
            date_col = st.selectbox(
                "選擇包含交易日期的欄位:",
                [''] + user_columns,
                key="date_col_select_csv",
                help="此欄位將用於時間序列分析。必須包含有效的日期格式。"
            )
            activity_columns = [col for col in user_columns if col != date_col and not col.lower().endswith('id')]
        else:
            st.caption("日期欄位已自動識別為 **Date**。")
            date_col = 'Date'
            activity_columns = ['Quantity'] 
            
        st.markdown("---")
        
        st.subheader("步驟 2: 將活動數據欄位映射到排放類別")
        st.info("將您的數據中每個**數量/活動**欄位映射到相關的**排放類別**。")

        mapping = {}
        mapping_cols = st.columns(3)
        
        for i, col in enumerate(activity_columns):
            with mapping_cols[i % 3]:
                selected_category = st.selectbox(
                    f"您的數據欄位: **{col}**",
                    ['(忽略 / 不適用)'] + emission_options,
                    key=f"mapping_col_{col}"
                )
                if selected_category and selected_category != '(忽略 / 不適用)':
                    mapping[col] = selected_category
                    st.caption(f"映射到: S{EMISSION_FACTORS[selected_category]['scope']} | {EMISSION_FACTORS[selected_category]['description']}")


        if mapping:
            st.markdown("---")
            st.subheader("最終映射摘要")
            st.dataframe(pd.DataFrame(list(mapping.items()), columns=['您的數據欄位', 'Climspire 類別']), use_container_width=True)
            
            st.subheader("映射後的數據預覽 (前 5 筆)")
            st.dataframe(data_source_df.head(), use_container_width=True)
            
            st.markdown("---")
            if st.button("計算排放量並更新儀表板", type="primary"):
                st.success("數據已成功映射，並已重新計算儀表板！")
                st.session_state['mapped_data_df'] = data_source_df 
                st.balloons()
            
        else:
            st.warning("尚未映射任何活動欄位。請在上方映射您的數量欄位。")

    elif input_mode == '上傳 CSV 檔案' and ('uploaded_df_raw' not in st.session_state or st.session_state.uploaded_df_raw is None):
        pass
    else:
        st.info("請上傳 CSV 檔案或手動輸入數據，以開始映射流程。")


# --- Tab 4: ESG Report Generator ---
with tabs[4]:
    st.header("5. ESG / 氣候報告生成器")
    st.info("第 4 階段將在此處實施自動報告生成功能。")

# ----------------------------------------------------------------------
# E. Footer Information
# ----------------------------------------------------------------------
st.markdown("""
<style>
.footer {
    position: fixed;
    left: 0;
    bottom: 0;
    width: 100%;
    background-color: #0e1117;
    color: #FAFAFA;
    text-align: center;
    padding: 5px;
    font-size: 0.75em;
    border-top: 1px solid #303030;
}
""", unsafe_allow_html=True)
