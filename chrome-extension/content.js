// 内容脚本 - 用于在网页上下文中执行DOM操作
// 这个脚本会被注入到匹配的网页中

console.log('文生图提示词自动处理工具 - 内容脚本已加载');

// 这个脚本提供了在页面上下文中执行的函数
// 通过chrome.scripting.executeScript调用

// 填充输入框的函数（在页面上下文中执行）
function fillInputField(selector, value) {
  const element = document.querySelector(selector);
  if (!element) {
    console.log(`未找到元素: ${selector}`);
    return false;
  }
  
  // 清空原有内容
  element.value = '';
  
  // 填入新值
  element.value = value;
  
  // 触发相关事件
  const inputEvent = new Event('input', { bubbles: true });
  const changeEvent = new Event('change', { bubbles: true });
  const keyupEvent = new Event('keyup', { bubbles: true });
  const keydownEvent = new Event('keydown', { bubbles: true });
  
  element.dispatchEvent(inputEvent);
  element.dispatchEvent(changeEvent);
  element.dispatchEvent(keyupEvent);
  element.dispatchEvent(keydownEvent);
  
  console.log(`成功填充元素: ${selector}，值: ${value.substring(0, 50)}...`);
  return true;
}

// 点击按钮的函数（在页面上下文中执行）
function clickButton(selector) {
  const element = document.querySelector(selector);
  if (!element) {
    console.log(`未找到按钮: ${selector}`);
    return false;
  }
  
  // 模拟点击
  element.click();
  
  console.log(`成功点击按钮: ${selector}`);
  return true;
}

// 检查元素是否存在
function checkElementExists(selector) {
  const element = document.querySelector(selector);
  return !!element;
}

// 暴露函数给插件后台脚本使用
// 这些函数将通过chrome.scripting.executeScript调用