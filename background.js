chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['ruler.js'] })
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' })
  } catch {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '×' })
  }
})
