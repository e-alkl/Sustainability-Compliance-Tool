import React, { useState, useMemo, useCallback } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { 
  BarChart, Users, Handshake, Factory, Search, Bell, Menu, TrendingUp, Shield, Droplet, Leaf, MessageSquare, CloudRain, Briefcase, FileText, Upload, LogOut, Settings
} from 'lucide-react';

// 註冊所有必要的 Chart.js 組件，包括 Filler
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// --- 輔助函式：LLM API 設置 ---
const apiKey = ""; // Canvas 將自動提供 API Key
const LLM_MODEL = "gemini-2.5-flash-preview-05-20";

/**
 * 呼叫 Gemini API 獲取回應
 * @param {string} prompt 用戶輸入的問題
 */
const fetchLLMResponse = async (prompt) => {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${LLM_MODEL}:generateContent?key=${apiKey}`;
  const systemPrompt = "你是一位專業的 ESG 顧問。請根據用戶提出的問題，提供簡潔、專業的建議或摘要。例如，如果用戶詢問'Scope 3 難點'，請總結其挑戰。";

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    tools: [{ "google_search": {} }],
    systemInstruction: { parts: [{ text: systemPrompt }] },
  };

  const maxRetries = 3;
  let delay = 1000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const result = await response.json();
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "抱歉，無法獲取回應。";
        // 為了簡單，這裡不處理 citations
        return text;
      } else if (response.status === 429 && attempt < maxRetries - 1) {
        // 遇到限流，指數退避重試
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2;
        continue;
      } else {
        return `API 錯誤: ${response.status} ${response.statusText}`;
      }
    } catch (error) {
      console.error("API 調用失敗:", error);
      if (attempt < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2;
        continue;
      }
      return "網路錯誤或伺服器無法連線。";
    }
  }
  return "嘗試多次後仍無法連線到 AI 服務。";
};


// --- 儀表板結構和數據定義 ---

const NAV_TABS = [
  { id: 'D', name: 'Dashboard', icon: BarChart },
  { id: 'E', name: 'Environmental', icon: Factory },
  { id: 'S', name: 'Social', icon: Users },
  { id: 'G', name: 'Governance', icon: Handshake },
];

// 通用 Chart.js 選項
const chartOptions = (titleText) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    title: { display: true, text: titleText, font: { size: 14 } },
    tooltip: { mode: 'index', intersect: false },
  },
  scales: {
    x: { display: true, grid: { display: false } },
    y: { beginAtZero: false, display: true, ticks: { callback: (value) => value.toLocaleString() } },
  },
  elements: { line: { tension: 0.4 } },
});

// --- 數據生成器 ---

const generateEnergyChartData = () => ({
  labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
  datasets: [{
    label: '能源消耗趨勢 (月度 kWh)',
    data: [3500, 3200, 4100, 4300, 3900, 4500, 4200],
    borderColor: 'rgb(59, 130, 246)', 
    backgroundColor: 'rgba(59, 130, 246, 0.2)', // 藍色透明填充
    fill: true,
    pointRadius: 4,
    pointBackgroundColor: 'rgb(59, 130, 246)',
  }],
});

/**
 * 通用圖表數據生成器，已修復黑色填充問題。
 * @param {string} label 數據集標籤
 * @param {string} color 線條顏色 (e.g., 'rgb(r, g, b)')
 * @param {boolean} fill 是否填充區域
 */
const generateChartData = (label, color = 'rgb(16, 185, 129)', fill = false) => {
  let backgroundColor = color;
  
  // 核心修復：使用明確的 RGBA 值來確保透明度
  if (fill) {
      if (color === 'rgb(16, 185, 129)') { // 綠色 (Emerald-500) 用於環境儀表板
          backgroundColor = 'rgba(16, 185, 129, 0.2)';
      } else if (color === 'rgb(249, 115, 22)') { // 橙色 (Orange-600) 用於社會儀表板
          backgroundColor = 'rgba(249, 115, 22, 0.2)';
      } else {
           // 預設藍色透明度
          backgroundColor = 'rgba(59, 130, 246, 0.2)'; 
      }
  }

  return {
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    datasets: [{
      label: label,
      data: [
        Math.floor(Math.random() * 500) + 100, 
        Math.floor(Math.random() * 500) + 100, 
        Math.floor(Math.random() * 500) + 100, 
        Math.floor(Math.random() * 500) + 100
      ],
      borderColor: color,
      backgroundColor: backgroundColor,
      fill: fill,
      tension: 0.3,
    }],
  };
};

// --- 通用元件 ---

const StatCard = ({ title, value, detail, icon: Icon, iconColor, bgColor }) => (
  // UI/UX 優化: 使用 shadow-xl 和 rounded-xl 增加質感
  <div className="p-5 bg-white rounded-xl shadow-xl flex items-center justify-between border border-gray-100 min-w-[220px]">
    <div>
      <p className="text-sm text-gray-500 font-medium">{title}</p>
      <p className="mt-1 text-3xl font-extrabold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{detail}</p>
    </div>
    <div className={`p-3 rounded-full ${bgColor}`}>
      <Icon className={`w-6 h-6 ${iconColor}`} />
    </div>
  </div>
);

const GovCard = ({ title, value, detail, icon: Icon, iconColor, bgColor }) => (
    // UI/UX 優化: 使用 shadow-xl
    <div className="p-6 bg-white rounded-xl shadow-xl border-t-4 border-violet-600">
        <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-700">{title}</h3>
            <div className={`p-3 rounded-xl ${bgColor}`}>
                <Icon className={`w-6 h-6 ${iconColor}`} />
            </div>
        </div>
        <p className="mt-4 text-3xl font-extrabold text-gray-900">{value}</p>
        <p className="text-sm text-gray-500 mt-1">{detail}</p>
    </div>
);

// 輔助元件：單個輸入欄位
const InputGroup = ({ label, name, value, onChange }) => (
    <div className="flex justify-between items-center py-1.5">
        <label className="text-gray-700 w-2/3 text-sm">{label}:</label>
        <input
            type="number"
            name={name}
            value={value}
            onChange={onChange}
            className="w-1/3 p-1 border border-gray-300 rounded-md text-right focus:border-green-500 focus:ring-green-500 text-sm"
            step="0.01"
        />
    </div>
);

// --- 聊天視窗元件 (保持不變) ---
const ChatWindow = ({ onClose, llmOutput, setLlmOutput, fetchLlmResponse }) => {
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSend = async () => {
        if (!input.trim()) return;
        const userMessage = input.trim();
        setLlmOutput(prev => [...prev, { role: 'user', text: userMessage }]);
        setInput('');
        setIsLoading(true);

        const response = await fetchLlmResponse(userMessage);

        setLlmOutput(prev => [...prev, { role: 'ai', text: response }]);
        setIsLoading(false);
    };

    return (
        <div className="fixed bottom-24 right-6 w-80 h-[400px] bg-white rounded-xl shadow-2xl flex flex-col border border-gray-200 z-50">
            <header className="p-4 bg-green-600 text-white rounded-t-xl flex justify-between items-center">
                <div className="font-bold flex items-center">
                    <CloudRain className="w-5 h-5 mr-2"/>
                    AI 智慧顧問 (Gemini)
                </div>
                <button onClick={onClose} className="p-1 hover:bg-green-700 rounded-full transition">&times;</button>
            </header>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {llmOutput.map((msg, index) => (
                    <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] p-3 rounded-lg text-sm ${
                            msg.role === 'user' 
                                ? 'bg-blue-500 text-white rounded-br-none' 
                                : 'bg-gray-100 text-gray-800 rounded-tl-none'
                        }`}>
                            {msg.text}
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex justify-start">
                         <div className="max-w-[75%] p-3 rounded-lg text-sm bg-gray-100 text-gray-800 rounded-tl-none">
                            <span className="animate-pulse">AI 正在思考中...</span>
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t border-gray-200 flex">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="輸入您的 ESG 問題..."
                    className="flex-1 p-2 border border-gray-300 rounded-l-lg focus:ring-green-500 focus:border-green-500 text-sm"
                    disabled={isLoading}
                />
                <button 
                    onClick={handleSend}
                    className="bg-green-600 text-white p-2 rounded-r-lg hover:bg-green-700 transition disabled:opacity-50"
                    disabled={isLoading}
                >
                    發送
                </button>
            </div>
        </div>
    );
};


// --- 各個儀表板頁面 ---

const DashboardOverview = () => {
  const energyData = useMemo(generateEnergyChartData, []);

  return (
    <div className="space-y-6 p-8">
      
      {/* 總覽卡片區 - 4張卡片 */}
      <div className="grid grid-cols-4 gap-6">
        <StatCard 
          title="GHG 排放 (tCO2e)" 
          value="12,500" 
          detail="較去年下降 2.5%" 
          icon={Leaf} 
          iconColor="text-green-600" 
          bgColor="bg-green-100" 
        />
        <StatCard 
          title="目標減排進度 (SB 253)" 
          value="15%" 
          detail="目標 30% (2030)" 
          icon={BarChart} 
          iconColor="text-blue-600" 
          bgColor="bg-blue-100" 
        />
        <StatCard 
          title="用水消耗 (m³)" 
          value="8,500" 
          detail="風險評估 (SB 261)" 
          icon={Droplet} 
          iconColor="text-yellow-600" 
          bgColor="bg-yellow-100" 
        />
        <StatCard 
          title="治理 (董事會)" 
          value="高" 
          detail="ESG 績效分數 80%" 
          icon={Shield} 
          iconColor="text-red-600" 
          bgColor="bg-red-100" 
        />
      </div>

      {/* 圖表和日曆區 */}
      <div className="grid grid-cols-3 gap-6">
        
        {/* 能源消耗趨勢圖 (佔 2/3 寬度) */}
        {/* UI/UX 優化: 使用 shadow-xl */}
        <div className="col-span-2 p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[450px]">
          <h3 className="text-lg font-semibold text-gray-700 mb-4 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-blue-500"/>
            能源消耗趨勢 (月度 kWh)
          </h3>
          <div className="h-[350px]">
            <Line 
              options={chartOptions("能源消耗趨勢 (月度 kWh)")} 
              data={energyData} 
            />
          </div>
        </div>

        {/* 氣候報告排程 (佔 1/3 寬度, 類似日曆功能) */}
        {/* UI/UX 優化: 使用 shadow-xl */}
        <div className="col-span-1 p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[450px]">
          <h3 className="text-lg font-semibold text-gray-700 mb-4 flex items-center">
            <FileText className="w-5 h-5 mr-2 text-violet-500"/>
            氣候報告排程
          </h3>
          <p className="text-gray-500 italic mt-6 text-sm">關鍵合規與審核截止日</p>
          <div className="mt-8 space-y-3">
             <div className="text-sm p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400 font-medium">
                **07/15:** GHG 數據審核截止
             </div>
             <div className="text-sm p-3 bg-green-50 rounded-lg border-l-4 border-green-400 font-medium">
                **08/01:** ESG 董事會報告提交
             </div>
             <div className="text-sm p-3 bg-yellow-50 rounded-lg border-l-4 border-yellow-400 font-medium">
                **09/01:** IFRS S2 風險評估會議
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const EnvironmentalDashboard = () => {
    // 擴展數據結構以符合 SB 253 詳情
    const [emissionData, setEmissionData] = useState({
      // Scope 1 (直接排放)
      s1_fuel_use: 500,       // 燃料使用量
      s1_process: 50,         // 現場製程排放
      s1_vehicles: 100,       // 車輛與機械設備排放
      s1_fugitive: 20,        // 逸散排放
      
      // Scope 2 (間接排放)
      s2_elec_loc: 200,       // 電力使用量 (location-based)
      s2_elec_market: 100,    // 電力使用量 (market-based)
      s2_purchased_energy: 300, // 購買的熱能、蒸汽、冷卻量

      // Scope 3 (價值鏈 - 簡化/關鍵類別)
      s3_purchased_goods: 800, // 購買商品與服務 (Cat 1)
      s3_capital_goods: 200,   // 資本品 (Cat 2)
      s3_upstream_td: 150,    // 上游運輸與配送 (Cat 4)
      s3_waste: 40,           // 廢棄物處理 (Cat 5)
      s3_commuting: 30,       // 員工通勤 (Cat 6)
      s3_business_travel: 50, // 商務旅行 (Cat 7)
      s3_downstream_td: 100,  // 下游運輸與配送 (Cat 9)
      s3_use_of_sold: 400,    // 已售產品的使用階段 (Cat 11)
    });
    const [fileName, setFileName] = useState(null);

    // 圖表數據：使用更清晰的顏色，並修復黑色填充問題
    const chartData = useMemo(() => generateChartData('總碳排放量 (噸 CO2e)', 'rgb(16, 185, 129)', true), []); // Emerald-500

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setEmissionData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFileName(file.name);
            console.log(`CSV 檔案已模擬上傳: ${file.name}`);
            // 實際應用中，會在這裡解析 CSV 並更新 emissionData
            console.warn('檔案上傳成功。實際數據更新邏輯已在控制台模擬。');
        }
    };

    // 計算總和 (tCO2e)
    const scope1Total = useMemo(() => (emissionData.s1_fuel_use + emissionData.s1_process + emissionData.s1_vehicles + emissionData.s1_fugitive).toFixed(2), [emissionData]);
    const scope2Total = useMemo(() => (emissionData.s2_elec_loc + emissionData.s2_elec_market + emissionData.s2_purchased_energy).toFixed(2), [emissionData]);
    const scope3Total = useMemo(() => (emissionData.s3_purchased_goods + emissionData.s3_capital_goods + emissionData.s3_upstream_td + emissionData.s3_waste + emissionData.s3_commuting + emissionData.s3_business_travel + emissionData.s3_downstream_td + emissionData.s3_use_of_sold).toFixed(2), [emissionData]);
    const totalEmissions = useMemo(() => (parseFloat(scope1Total) + parseFloat(scope2Total) + parseFloat(scope3Total)).toFixed(2), [scope1Total, scope2Total, scope3Total]);


    return (
        <div className="space-y-6 p-8">
            <h2 className="text-3xl font-bold text-gray-800">環境績效詳情與數據輸入 (SB 253)</h2>
            
            {/* 數據總覽卡片 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard 
                    title="總 GHG 排放 (tCO2e)" 
                    value={totalEmissions} 
                    detail="根據 IFRS S2 進行報告" 
                    icon={Leaf} 
                    iconColor="text-green-600" 
                    bgColor="bg-green-100" 
                />
                <StatCard title="Scope 1 (直接)" value={scope1Total} detail="噸 CO2e" icon={Factory} iconColor="text-red-600" bgColor="bg-red-100" />
                <StatCard title="Scope 2 (間接)" value={scope2Total} detail="噸 CO2e" icon={Factory} iconColor="text-blue-600" bgColor="bg-blue-100" />
                <StatCard title="Scope 3 (價值鏈)" value={scope3Total} detail="噸 CO2e" icon={Users} iconColor="text-yellow-600" bgColor="bg-yellow-100" />
            </div>

            {/* 圖表與數據輸入區 */}
            <div className="grid grid-cols-3 gap-6">
                
                {/* 排放趨勢圖 (佔 2/3 寬度) - UI/UX 優化: 使用 shadow-xl, 增加高度以平衡右側長表單 */}
                <div className="col-span-2 p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[800px]">
                    <h3 className="text-lg font-semibold text-gray-700 mb-4">每月碳排放趨勢 (噸 CO2e)</h3>
                    <div className="h-[calc(100%-40px)]">
                        <Line options={chartOptions("每月碳排放趨勢 (噸 CO2e)")} data={chartData} />
                    </div>
                </div>
                
                {/* 數據手動輸入與上傳 (佔 1/3 寬度) - 增加高度並加入滾動條，確保所有新欄位可視 */}
                <div className="col-span-1 p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[800px] flex flex-col">
                    <h3 className="text-lg font-semibold text-gray-700 mb-4 flex items-center">
                        <Upload className="w-5 h-5 mr-2 text-violet-500"/>
                        數據手動輸入 (tCO2e)
                    </h3>
                    <p className="text-xs text-gray-500 mb-3">遵循 GHG 議定書與 TCFD/IFRS S2 框架。</p>
                    
                    {/* CSV 上傳 */}
                    <div className="mb-4 p-3 border-2 border-dashed border-gray-300 rounded-lg text-center bg-gray-50">
                        <input 
                            type="file" 
                            accept=".csv" 
                            onChange={handleFileUpload} 
                            className="hidden" 
                            id="csv-upload" 
                        />
                        <label htmlFor="csv-upload" className="text-sm text-blue-600 cursor-pointer hover:text-blue-800 flex items-center justify-center">
                           <Upload className="w-4 h-4 mr-1"/> {fileName || '點擊上傳 CSV 檔案'}
                        </label>
                    </div>

                    {/* 輸入表單 - 增加垂直滾動條 */}
                    <div className="flex-1 overflow-y-auto pr-2">
                        <div className="space-y-3">
                            
                            {/* Scope 1 */}
                            <p className="font-bold text-base text-red-600 border-b-2 border-red-200 pb-1 pt-2 mb-2">Scope 1 – 直接排放</p>
                            <InputGroup label="燃料使用量" name="s1_fuel_use" value={emissionData.s1_fuel_use} onChange={handleInputChange} />
                            <InputGroup label="現場製程排放" name="s1_process" value={emissionData.s1_process} onChange={handleInputChange} />
                            <InputGroup label="車輛與設備排放" name="s1_vehicles" value={emissionData.s1_vehicles} onChange={handleInputChange} />
                            <InputGroup label="逸散排放 (冷媒/氣體)" name="s1_fugitive" value={emissionData.s1_fugitive} onChange={handleInputChange} />
                            
                            {/* Scope 2 */}
                            <p className="font-bold text-base text-blue-600 border-b-2 border-blue-200 pb-1 pt-4 mb-2">Scope 2 – 間接排放 (電力/熱能)</p>
                            <InputGroup label="電力 (Location-based)" name="s2_elec_loc" value={emissionData.s2_elec_loc} onChange={handleInputChange} />
                            <InputGroup label="電力 (Market-based)" name="s2_elec_market" value={emissionData.s2_elec_market} onChange={handleInputChange} />
                            <InputGroup label="購買的熱能/蒸汽/冷卻" name="s2_purchased_energy" value={emissionData.s2_purchased_energy} onChange={handleInputChange} />
                            
                            {/* Scope 3 */}
                            <p className="font-bold text-base text-yellow-600 border-b-2 border-yellow-200 pb-1 pt-4 mb-2">Scope 3 – 價值鏈排放 (Upstream)</p>
                            <InputGroup label="購買商品與服務 (Cat 1)" name="s3_purchased_goods" value={emissionData.s3_purchased_goods} onChange={handleInputChange} />
                            <InputGroup label="資本品 (Cat 2)" name="s3_capital_goods" value={emissionData.s3_capital_goods} onChange={handleInputChange} />
                            <InputGroup label="上游運輸與配送 (Cat 4)" name="s3_upstream_td" value={emissionData.s3_upstream_td} onChange={handleInputChange} />
                            <InputGroup label="廢棄物處理 (Cat 5)" name="s3_waste" value={emissionData.s3_waste} onChange={handleInputChange} />
                            <InputGroup label="員工通勤 (Cat 6)" name="s3_commuting" value={emissionData.s3_commuting} onChange={handleInputChange} />
                            <InputGroup label="商務旅行 (Cat 7)" name="s3_business_travel" value={emissionData.s3_business_travel} onChange={handleInputChange} />
                            
                            <p className="font-bold text-base text-yellow-600 border-b-2 border-yellow-200 pb-1 pt-4 mb-2">Scope 3 – 價值鏈排放 (Downstream)</p>
                            <InputGroup label="下游運輸與配送 (Cat 9)" name="s3_downstream_td" value={emissionData.s3_downstream_td} onChange={handleInputChange} />
                            <InputGroup label="已售產品的使用階段 (Cat 11)" name="s3_use_of_sold" value={emissionData.s3_use_of_sold} onChange={handleInputChange} />
                        </div>
                    </div>
                    
                    <button className="w-full mt-4 p-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex-shrink-0">
                        儲存並更新數據
                    </button>
                </div>
            </div>
        </div>
    );
};


const SocialDashboard = () => {
    // 圖表數據: 確保使用正確的顏色和透明度
    const chartData = useMemo(() => generateChartData('員工流失率 (%)', 'rgb(249, 115, 22)', true), []); // Orange-600

    const socialMetrics = [
        { title: '員工培訓總時數', value: '1,500 hrs', detail: '較上季度增加 12%', icon: Briefcase, color: 'text-violet-600', bg: 'bg-violet-100' },
        { title: '健康安全事件數', value: '3', detail: '較去年下降 40%', icon: Shield, color: 'text-red-600', bg: 'bg-red-100' },
        { title: '女性領導者比例', value: '45%', detail: '目標 50%', icon: Users, color: 'text-blue-600', bg: 'bg-blue-100' },
        { title: '性別薪酬比 (女性/男性)', value: '0.98:1', detail: '已接近平等', icon: Handshake, color: 'text-yellow-600', bg: 'bg-yellow-100' },
    ];

    return (
        <div className="space-y-6 p-8">
            <h2 className="text-3xl font-bold text-gray-800">社會影響力與人力資本</h2>
            
            {/* 擴展後的社會指標卡片 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {socialMetrics.map((metric, index) => (
                    <StatCard 
                        key={index}
                        title={metric.title} 
                        value={metric.value} 
                        detail={metric.detail} 
                        icon={metric.icon} 
                        iconColor={metric.color} 
                        bgColor={metric.bg} 
                    />
                ))}
            </div>

            {/* 趨勢圖 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* UI/UX 優化: 使用 shadow-xl */}
                <div className="p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[400px]">
                   <h3 className="text-lg font-semibold text-gray-700 mb-4">季度員工流失率 (%)</h3>
                   <Line options={chartOptions("季度員工流失率 (%)")} data={chartData} />
                </div>
                {/* UI/UX 優化: 使用 shadow-xl */}
                <div className="p-6 bg-white rounded-xl shadow-xl border border-gray-100 h-[400px] flex flex-col justify-center items-center">
                    <h3 className="text-xl font-semibold text-gray-700 mb-4">社區投資總額</h3>
                    <p className="text-6xl font-extrabold text-green-600">$500K</p>
                    <p className="text-sm text-gray-500 mt-2">年度目標達成率 100%</p>
                    <div className="mt-6 p-3 bg-green-50 rounded-lg text-green-700 text-sm">
                        員工志願服務時數已達 5000 小時。
                    </div>
                </div>
            </div>
        </div>
    );
};


const GovernanceDashboard = () => {
    const riskData = [
        { description: 'SB 253 範疇三數據精確性', severity: '高', status: '進行中', deadline: 'Q4 2024' },
        { description: '極端天氣導致營運中斷', severity: '中', status: '緩解中', deadline: '持續' },
        { description: '碳邊境調整機制 (CBAM) 合規', severity: '中', status: '已完成', deadline: 'Q3 2024' },
    ];

    const getSeverityColor = (severity) => {
        switch (severity) {
            case '高': return 'bg-red-100 text-red-800 border-red-400';
            case '中': return 'bg-yellow-100 text-yellow-800 border-yellow-400';
            default: return 'bg-gray-100 text-gray-800 border-gray-400';
        }
    };

    return (
        <div className="space-y-6 p-8">
            <h2 className="text-3xl font-bold text-gray-800">治理 (SB 261 氣候風險監管)</h2>

            {/* 風險監管卡片區 - 3張卡片 */}
            <div className="grid grid-cols-3 gap-6">
                <GovCard 
                    title="董事會 ESG 培訓完成率" 
                    value="100%" 
                    detail="年度合規目標達成" 
                    icon={Users} 
                    iconColor="text-green-600" 
                    bgColor="bg-green-100" 
                />
                <GovCard 
                    title="風險委員會會議頻率" 
                    value="季度" 
                    detail="合規: 每季一次" 
                    icon={BarChart} 
                    iconColor="text-violet-600" 
                    bgColor="bg-violet-100" 
                />
                <GovCard 
                    title="高管薪酬與 ESG 掛鉤" 
                    value="80%" 
                    detail="超過行業平均 15%" 
                    icon={TrendingUp} 
                    iconColor="text-orange-600" 
                    bgColor="bg-orange-100" 
                />
            </div>

            {/* 關鍵風險登記與狀態表格 - UI/UX 優化: 使用 shadow-xl */}
            <div className="p-6 bg-white rounded-xl shadow-xl border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-700 mb-6">關鍵風險登記與狀態</h3>
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">風險描述</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">嚴重程度</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">當前狀態</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">目標期限</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {riskData.map((risk, index) => (
                            <tr key={index} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{risk.description}</td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`px-3 inline-flex text-xs leading-5 font-semibold rounded-full ${getSeverityColor(risk.severity)}`}>
                                        {risk.severity}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{risk.status}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{risk.deadline}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};


// --- 主應用程式元件 ---

const App = () => {
  const [activeTab, setActiveTab] = useState(NAV_TABS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [llmOutput, setLlmOutput] = useState([
    { role: 'ai', text: '您好！我是您的 ESG 智慧顧問。請問您有任何關於環境數據、IFRS S1/S2、TCFD 或治理風險的問題嗎？' }
  ]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // 模擬通知數據
  const notifications = [
      { id: 1, text: 'GHG 數據審核截止日期臨近。', unread: true },
      { id: 2, text: 'SB 253 報告草稿已生成。', unread: true },
      { id: 3, text: '董事會會議紀要已更新。', unread: false },
  ];
  const unreadCount = notifications.filter(n => n.unread).length;

  const handleSearch = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    // 模擬搜索邏輯: 在控制台記錄搜索並提供 UI 反饋
    console.log(`正在搜索: ${query}`);
  };

  const handleNotificationClick = () => {
    setIsNotificationOpen(prev => !prev);
    // 實際應用中會在這裡將通知標記為已讀
  };
  
  const handleUserMenuClick = () => {
    setIsUserMenuOpen(prev => !prev);
  };
  
  const handleUserAction = (action) => {
    console.log(`執行用戶動作: ${action}`);
    setIsUserMenuOpen(false);
  };


  const renderContent = () => {
    switch (activeTab) {
      case 'D':
        return <DashboardOverview />;
      case 'E':
        return <EnvironmentalDashboard />;
      case 'S':
        return <SocialDashboard />;
      case 'G':
        return <GovernanceDashboard />;
      default:
        return <div>選擇一個分頁以開始。</div>;
    }
  };

  const MemoizedChatWindow = useCallback(() => (
    <ChatWindow 
        onClose={() => setIsChatOpen(false)} 
        llmOutput={llmOutput} 
        setLlmOutput={setLlmOutput} 
        fetchLlmResponse={fetchLLMResponse}
    />
  ), [llmOutput]);

  return (
    <div className="min-h-screen bg-gray-100 flex font-sans">
      
      {/* 側邊導航欄 (Sidebar) */}
      <div className="w-64 bg-gray-800 shadow-2xl h-screen flex flex-col fixed top-0 left-0">
        <div className="text-2xl font-bold text-white mb-8 p-6 flex items-center">
            {/* 6) Climspire 圖標 */}
            <Leaf className="w-6 h-6 mr-2 text-green-400"/>
            <span className="text-green-400">Climspire</span>
        </div>
        <nav className="flex flex-col space-y-2 px-4">
          {NAV_TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-3 p-3 rounded-lg transition-all duration-200 text-left 
                  ${isActive 
                    ? 'bg-green-600 text-white shadow-md' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                  }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{tab.name}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 主內容區 */}
      <div className="flex-1 ml-64 flex flex-col">
        
        {/* 頂部 Header */}
        <header className="bg-white shadow-sm h-16 flex items-center justify-between px-8 sticky top-0 z-10 border-b border-gray-200">
            <div className="flex items-center space-x-4">
                <h1 className="text-xl font-bold text-gray-800">{NAV_TABS.find(t => t.id === activeTab)?.name || 'Dashboard'}</h1>
                <span className="text-gray-400">|</span>
                <p className="text-gray-600">Hello, Matt 👋</p>
            </div>
            <div className="flex items-center space-x-4 relative">
                
                {/* 4) 搜索欄功能化 */}
                <div className="relative">
                    <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2"/>
                    <input 
                        type="text" 
                        placeholder="搜索項目 (E, S, G...)" 
                        value={searchQuery}
                        onChange={handleSearch}
                        className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-violet-500 focus:border-violet-500 transition duration-150 w-64 text-sm"
                    />
                     {searchQuery && (
                        <p className="absolute left-0 top-full mt-1 px-2 py-1 bg-gray-700 text-white text-xs rounded-lg shadow-lg z-20">
                            正在搜索 "{searchQuery}"...
                        </p>
                    )}
                </div>

                {/* 7) 鈴鐺功能化 */}
                <button onClick={handleNotificationClick} className="relative p-1 rounded-full hover:bg-gray-200 transition">
                    <Bell className="w-6 h-6 text-gray-500 cursor-pointer hover:text-violet-600"/>
                    {unreadCount > 0 && (
                        <span className="absolute top-0 right-0 block h-3 w-3 rounded-full ring-2 ring-white bg-red-500 text-xs text-white flex items-center justify-center p-0.5">
                            {/* {unreadCount} */}
                        </span>
                    )}
                </button>
                
                {isNotificationOpen && (
                    <div className="absolute right-20 top-14 w-64 bg-white rounded-xl shadow-2xl border border-gray-200 z-30">
                        <div className="p-3 font-semibold text-gray-700 border-b">通知 ({unreadCount} 未讀)</div>
                        <ul className="divide-y divide-gray-100">
                            {notifications.map(n => (
                                <li key={n.id} className={`p-3 text-sm hover:bg-gray-50 cursor-pointer ${n.unread ? 'font-medium bg-blue-50' : 'text-gray-600'}`}>
                                    {n.text}
                                </li>
                            ))}
                        </ul>
                        <div className="p-3 text-center text-blue-600 text-sm hover:bg-gray-50 rounded-b-xl cursor-pointer">
                            查看所有
                        </div>
                    </div>
                )}
                
                {/* 8) 用戶圖標功能化 */}
                <button onClick={handleUserMenuClick} className="w-8 h-8 bg-violet-200 rounded-full flex items-center justify-center text-violet-800 font-semibold cursor-pointer hover:ring-2 ring-violet-400 transition">
                    M
                </button>
                {isUserMenuOpen && (
                    <div className="absolute right-0 top-14 w-40 bg-white rounded-xl shadow-2xl border border-gray-200 z-30">
                        <div className="p-3 text-sm font-semibold border-b text-gray-700">Matt's Profile</div>
                        <ul className="py-1">
                            <li className="flex items-center px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer" onClick={() => handleUserAction('Profile')}>
                                <Users className="w-4 h-4 mr-2"/> 個人資料
                            </li>
                            <li className="flex items-center px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer" onClick={() => handleUserAction('Settings')}>
                                <Settings className="w-4 h-4 mr-2"/> 設定
                            </li>
                            <li className="flex items-center px-3 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer border-t mt-1" onClick={() => handleUserAction('Logout')}>
                                <LogOut className="w-4 h-4 mr-2"/> 登出
                            </li>
                        </ul>
                    </div>
                )}
            </div>
        </header>
        
        {/* 渲染頁面內容 */}
        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>

      {/* 5) LLM 聊天浮動按鈕 */}
      <button 
        onClick={() => setIsChatOpen(true)}
        className="fixed bottom-6 right-6 p-4 bg-green-600 text-white rounded-full shadow-lg hover:bg-green-700 transition z-40 transform hover:scale-105"
        title="開啟 AI 顧問"
      >
        <MessageSquare className="w-6 h-6"/>
      </button>

      {/* 渲染 LLM 聊天視窗 */}
      {isChatOpen && <MemoizedChatWindow />}
    </div>
  );
};

export default App;
