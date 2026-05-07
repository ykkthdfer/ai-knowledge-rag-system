import type { ThemeConfig } from 'antd'

export const cyberpunkTheme: ThemeConfig = {
  token: {
    colorPrimary: '#00ffff',
    colorBgBase: '#0a0a0f',
    colorBgContainer: 'rgba(15, 15, 25, 0.9)',
    colorBgElevated: 'rgba(20, 20, 35, 0.95)',
    colorText: '#e0e0ff',
    colorTextSecondary: '#8888aa',
    colorBorder: 'rgba(0, 255, 255, 0.2)',
    colorBorderSecondary: 'rgba(0, 255, 255, 0.1)',
    borderRadius: 4,
    fontFamily: "'Orbitron', 'Rajdhani', 'Courier New', monospace",
    colorLink: '#00ffff',
    colorInfo: '#00ffff',
    colorSuccess: '#00ff80',
    colorWarning: '#ffff00',
    colorError: '#ff00ff',
  },
  components: {
    Button: {
      colorPrimary: '#00ffff',
      algorithm: true,
      primaryShadow: '0 0 10px rgba(0, 255, 255, 0.3)',
    },
    Input: {
      colorBgContainer: 'rgba(10, 10, 20, 0.8)',
      colorBorder: 'rgba(0, 255, 255, 0.2)',
      activeBorderColor: '#00ffff',
      hoverBorderColor: '#00ffff',
    },
    Select: {
      colorBgContainer: 'rgba(10, 10, 20, 0.8)',
      colorBorder: 'rgba(0, 255, 255, 0.2)',
    },
    Card: {
      colorBgContainer: 'rgba(15, 15, 25, 0.9)',
      colorBorderSecondary: 'rgba(0, 255, 255, 0.2)',
    },
    Table: {
      colorBgContainer: 'rgba(15, 15, 25, 0.9)',
      headerBg: 'rgba(0, 255, 255, 0.1)',
      headerColor: '#00ffff',
      rowHoverBg: 'rgba(0, 255, 255, 0.05)',
    },
    Menu: {
      colorBgContainer: 'rgba(10, 10, 20, 0.95)',
      colorItemBgSelected: 'rgba(0, 255, 255, 0.15)',
      colorItemTextSelected: '#00ffff',
      colorActiveBarBorderSize: 0,
    },
    Modal: {
      contentBg: 'rgba(15, 15, 25, 0.98)',
      headerBg: 'rgba(15, 15, 25, 0.98)',
      footerBg: 'rgba(15, 15, 25, 0.98)',
      titleColor: '#00ffff',
      colorText: '#e0e0ff',
    },
    Tabs: {
      colorBgContainer: 'transparent',
      inkBarColor: '#00ffff',
      itemActiveColor: '#00ffff',
      itemSelectedColor: '#00ffff',
    },
  },
}

export const cyberpunkLayoutTheme = {
  siderBg: 'rgba(10, 10, 20, 0.95)',
  headerBg: 'rgba(10, 10, 20, 0.95)',
  bodyBg: 'transparent',
  footerBg: 'transparent',
}
