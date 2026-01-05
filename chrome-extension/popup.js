// 全局变量
let isExecuting = false;
let executionController = null;

// DOM元素
const apiUrlInput = document.getElementById('apiUrl');
const apiKeyInput = document.getElementById('apiKey');
const targetSelectorInput = document.getElementById('targetSelector');
const buttonSelectorInput = document.getElementById('buttonSelector');
const repeatCountInput = document.getElementById('repeatCount');
const executeBtn = document.getElementById('executeBtn');
const stopBtn = document.getElementById('stopBtn');
const logArea = document.getElementById('logArea');

// 默认配置
const DEFAULT_API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'; // 通义千问API

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', async () => {
  // 加载保存的配置
  await loadSavedConfig();
  
  // 设置默认API地址
  if (!apiUrlInput.value) {
    apiUrlInput.value = DEFAULT_API_URL;
  }
  
  // 绑定事件监听器
  bindEventListeners();
});

// 绑定事件监听器
function bindEventListeners() {
  // 输入框失焦时保存配置
  apiUrlInput.addEventListener('blur', saveConfig);
  apiKeyInput.addEventListener('blur', saveConfig);
  targetSelectorInput.addEventListener('blur', saveConfig);
  buttonSelectorInput.addEventListener('blur', saveConfig);
  repeatCountInput.addEventListener('blur', saveConfig);
  
  // 限制重复次数范围
  repeatCountInput.addEventListener('input', function() {
    const value = parseInt(this.value);
    if (value < 1) this.value = 1;
    if (value > 10) this.value = 10;
  });
  
  // 执行按钮点击事件
  executeBtn.addEventListener('click', startExecution);
  
  // 停止按钮点击事件
  stopBtn.addEventListener('click', stopExecution);
}

// 加载保存的配置
async function loadSavedConfig() {
  try {
    const result = await chrome.storage.local.get([
      'apiUrl', 
      'apiKey', 
      'targetSelector', 
      'buttonSelector', 
      'repeatCount'
    ]);
    
    if (result.apiUrl) apiUrlInput.value = result.apiUrl;
    if (result.apiKey) apiKeyInput.value = result.apiKey;
    if (result.targetSelector) targetSelectorInput.value = result.targetSelector;
    if (result.buttonSelector) buttonSelectorInput.value = result.buttonSelector;
    if (result.repeatCount) repeatCountInput.value = result.repeatCount;
  } catch (error) {
    addLog(`加载配置失败: ${error.message}`, 'error');
  }
}

// 保存配置
async function saveConfig() {
  try {
    const config = {
      apiUrl: apiUrlInput.value,
      apiKey: apiKeyInput.value,
      targetSelector: targetSelectorInput.value,
      buttonSelector: buttonSelectorInput.value,
      repeatCount: parseInt(repeatCountInput.value) || 1
    };
    
    await chrome.storage.local.set(config);
  } catch (error) {
    addLog(`保存配置失败: ${error.message}`, 'error');
  }
}

// 开始执行
async function startExecution() {
  // 验证配置
  if (!validateConfig()) {
    return;
  }
  
  // 更新执行状态
  isExecuting = true;
  executeBtn.disabled = true;
  executeBtn.textContent = '执行中...';
  stopBtn.style.display = 'block';
  
  // 创建执行控制器
  executionController = new AbortController();
  
  try {
    // 获取配置
    const config = {
      apiUrl: apiUrlInput.value,
      apiKey: apiKeyInput.value,
      targetSelector: targetSelectorInput.value,
      buttonSelector: buttonSelectorInput.value,
      repeatCount: parseInt(repeatCountInput.value) || 1
    };
    
    // 执行主流程
    await executeMainFlow(config, executionController.signal);
    
    addLog('全部任务执行完成！', 'success');
  } catch (error) {
    if (error.name === 'AbortError') {
      addLog('任务已手动停止', 'info');
    } else {
      addLog(`执行失败: ${error.message}`, 'error');
    }
  } finally {
    // 恢复按钮状态
    isExecuting = false;
    executeBtn.disabled = false;
    executeBtn.textContent = '开始生成并执行';
    stopBtn.style.display = 'none';
    executionController = null;
  }
}

// 停止执行
function stopExecution() {
  if (executionController) {
    executionController.abort();
  }
}

// 执行主流程
async function executeMainFlow(config, abortSignal) {
  for (let i = 1; i <= config.repeatCount; i++) {
    // 检查是否被中止
    if (abortSignal.aborted) {
      throw new Error('AbortError');
    }
    
    addLog(`开始执行第${i}次任务`, 'info');
    
    try {
      // 生成提示词
      const prompt = await generatePrompt(config, abortSignal);
      
      if (!prompt) {
        addLog(`第${i}次任务：提示词生成失败`, 'error');
        continue;
      }
      
      // 填充文本框
      const fillResult = await fillTargetElement(config, prompt, abortSignal);
      if (!fillResult) {
        addLog(`第${i}次任务：填充文本框失败`, 'error');
        continue;
      }
      
      // 点击按钮
      const clickResult = await clickTargetButton(config, abortSignal);
      if (!clickResult) {
        addLog(`第${i}次任务：点击按钮失败`, 'error');
        continue;
      }
      
      addLog(`第${i}次任务完成`, 'success');
      
      // 如果不是最后一次，等待延时
      if (i < config.repeatCount) {
        await sleep(2000, abortSignal); // 2秒延时
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        throw error;
      }
      addLog(`第${i}次任务出错: ${error.message}`, 'error');
    }
  }
}

// 生成提示词
async function generatePrompt(config, abortSignal) {
  addLog('正在生成提示词...', 'info');
  
  try {
    // 预设系统提示词
    const systemPrompt = `你是一个专业的文生图提示词生成器。请生成一个详细的、高质量的文生图提示词，用于生成高质量的图像。提示词应该包含主体、场景、风格、光线、色彩、构图等元素。请直接输出提示词，不要添加其他说明。`;
    
    const requestBody = {
      model: "qwen-max", // 使用通义千问模型
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "请生成一个文生图提示词" }
      ],
      temperature: 0.7
    };
    
    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify(requestBody),
      signal: abortSignal
    });
    
    if (!response.ok) {
      throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('API返回格式不正确');
    }
    
    let prompt = data.choices[0].message.content.trim();
    
    // 如果返回的是数组，取第一项
    if (Array.isArray(prompt)) {
      prompt = prompt[0] || '';
    }
    
    addLog('提示词生成成功', 'success');
    return prompt;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    addLog(`提示词生成失败: ${error.message}`, 'error');
    return null;
  }
}

// 填充目标元素
async function fillTargetElement(config, prompt, abortSignal) {
  addLog('正在填充文本框...', 'info');
  
  try {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // 注入脚本填充文本框
    const result = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillInputField,
      args: [config.targetSelector, prompt],
      signal: abortSignal
    });
    
    if (result && result[0] && result[0].result === true) {
      addLog('文本框填充成功', 'success');
      return true;
    } else {
      addLog('未找到目标文本框或填充失败', 'error');
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    addLog(`填充文本框失败: ${error.message}`, 'error');
    return false;
  }
}

// 点击目标按钮
async function clickTargetButton(config, abortSignal) {
  addLog('正在点击按钮...', 'info');
  
  try {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // 注入脚本点击按钮
    const result = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: clickButton,
      args: [config.buttonSelector],
      signal: abortSignal
    });
    
    if (result && result[0] && result[0].result === true) {
      addLog('按钮点击成功', 'success');
      return true;
    } else {
      addLog('未找到目标按钮或点击失败', 'error');
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      throw error;
    }
    addLog(`点击按钮失败: ${error.message}`, 'error');
    return false;
  }
}

// 在页面中填充输入框的函数
function fillInputField(selector, value) {
  const element = document.querySelector(selector);
  if (!element) {
    return false;
  }
  
  // 清空原有内容
  element.value = '';
  
  // 填入新值
  element.value = value;
  
  // 触发相关事件
  const inputEvent = new Event('input', { bubbles: true });
  const changeEvent = new Event('change', { bubbles: true });
  element.dispatchEvent(inputEvent);
  element.dispatchEvent(changeEvent);
  
  return true;
}

// 在页面中点击按钮的函数
function clickButton(selector) {
  const element = document.querySelector(selector);
  if (!element) {
    return false;
  }
  
  // 模拟点击
  element.click();
  
  return true;
}

// 验证配置
function validateConfig() {
  if (!apiUrlInput.value.trim()) {
    alert('请填写API地址');
    return false;
  }
  
  if (!apiKeyInput.value.trim()) {
    alert('请填写API密钥');
    return false;
  }
  
  if (!targetSelectorInput.value.trim()) {
    alert('请填写目标文本框CSS选择器');
    return false;
  }
  
  if (!buttonSelectorInput.value.trim()) {
    alert('请填写目标按钮CSS选择器');
    return false;
  }
  
  const repeatCount = parseInt(repeatCountInput.value);
  if (isNaN(repeatCount) || repeatCount < 1 || repeatCount > 10) {
    alert('重复执行次数必须在1-10之间');
    return false;
  }
  
  return true;
}

// 添加日志
function addLog(message, type = 'info') {
  const logItem = document.createElement('div');
  logItem.className = `log-item ${type}`;
  logItem.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  logArea.appendChild(logItem);
  
  // 滚动到底部
  logArea.scrollTop = logArea.scrollHeight;
  
  console.log(`[文生图插件] ${message}`);
}

// 延时函数
function sleep(ms, abortSignal) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(resolve, ms);
    
    if (abortSignal) {
      abortSignal.addEventListener('abort', () => {
        clearTimeout(timeoutId);
        reject(new Error('AbortError'));
      });
    }
  });
}