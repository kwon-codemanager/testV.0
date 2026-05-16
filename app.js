// app.js

// --- 상태 관리 ---
let nodes = [
    { id: 'root', x: window.innerWidth / 2, y: window.innerHeight / 2, title: '메인 개념', level: 'green', notes: '여기에 딥다이브 메모를 작성하세요.\n\n예: "중력"에 대한 핵심 정의 및 공식 정리' }
];
let edges = [];
let pan = { x: 0, y: 0 };
let selectedNodeId = null;

// 드래그 상태
let isDraggingCanvas = false;
let draggingNodeId = null;
let dragStart = { x: 0, y: 0 };

// 테마 매핑
const theme = {
    green: { border: 'border-green-500', dot: 'bg-green-500' },
    yellow: { border: 'border-yellow-500', dot: 'bg-yellow-500' },
    red: { border: 'border-red-500', dot: 'bg-red-500' }
};

// --- DOM 요소 ---
const canvasContainer = document.getElementById('canvas-container');
const canvasBg = document.getElementById('canvas-bg');
const nodesContainer = document.getElementById('nodes-container');
const edgesContainer = document.getElementById('edges-container');
const sidePanel = document.getElementById('side-panel');

// 패널 요소
const inputTitle = document.getElementById('panel-title');
const inputNotes = document.getElementById('panel-notes');
const levelBtns = document.querySelectorAll('.level-btn');
const btnClosePanel = document.getElementById('btn-close-panel');
const btnAiSummary = document.getElementById('btn-ai-summary');
const aiLoading = document.getElementById('ai-loading');

// --- 초기화 ---
function init() {
    render();
    setupEventListeners();
    lucide.createIcons(); // 아이콘 렌더링
}

// --- 렌더링 로직 ---
function render() {
    // 배경 및 컨테이너 이동
    canvasBg.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
    nodesContainer.style.transform = `translate(${pan.x}px, ${pan.y}px)`;
    edgesContainer.style.transform = `translate(${pan.x}px, ${pan.y}px)`;

    // 노드 렌더링
    nodesContainer.innerHTML = '';
    nodes.forEach(node => {
        const isSelected = node.id === selectedNodeId;
        const nodeTheme = theme[node.level];
        
        const nodeEl = document.createElement('div');
        nodeEl.className = `node ${isSelected ? 'selected' : ''}`;
        nodeEl.style.left = `${node.x}px`;
        nodeEl.style.top = `${node.y}px`;
        nodeEl.dataset.id = node.id;
        
        let deleteBtnHtml = '';
        if (node.id !== 'root') {
            deleteBtnHtml = `
                <button class="quick-btn delete w-8 h-8 bg-white text-red-500 rounded-full shadow hover:bg-red-50 border border-slate-200 flex items-center justify-center transition-transform hover:scale-110" title="삭제">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            `;
        }

        nodeEl.innerHTML = `
            ${deleteBtnHtml}
            <div class="node-content px-6 py-3.5 rounded-2xl shadow-sm border-[2.5px] bg-white flex items-center gap-3 min-w-[140px] justify-center ${nodeTheme.border}">
                <div class="w-3.5 h-3.5 rounded-full ${nodeTheme.dot} shadow-sm border border-white/50"></div>
                <span class="font-bold text-slate-800 text-[16px] tracking-tight whitespace-nowrap">${escapeHtml(node.title || '새 개념')}</span>
            </div>
            <button class="quick-btn add w-9 h-9 bg-indigo-500 text-white rounded-full shadow-md hover:bg-indigo-600 flex items-center justify-center transition-transform hover:scale-110" title="하위 추가">
                <i data-lucide="plus" class="w-5 h-5"></i>
            </button>
        `;
        
        nodesContainer.appendChild(nodeEl);
    });

    // 선 렌더링
    edgesContainer.innerHTML = '';
    edges.forEach(edge => {
        const source = nodes.find(n => n.id === edge.source);
        const target = nodes.find(n => n.id === edge.target);
        if (!source || !target) return;

        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const pathData = `M ${source.x} ${source.y} C ${source.x + dx/2} ${source.y}, ${target.x - dx/2} ${target.y}, ${target.x} ${target.y}`;
        
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute('d', pathData);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', '#cbd5e1');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('class', 'transition-all duration-75');
        
        edgesContainer.appendChild(path);
    });

    // 새롭게 추가된 아이콘 렌더링
    lucide.createIcons();

    // 사이드 패널 업데이트
    updatePanel();
}

function updatePanel() {
    const selectedNode = nodes.find(n => n.id === selectedNodeId);
    
    if (selectedNode) {
        sidePanel.classList.remove('translate-x-full');
        // 값 바인딩 (활성화된 입력창은 덮어쓰지 않음)
        if(document.activeElement !== inputTitle) inputTitle.value = selectedNode.title;
        if(document.activeElement !== inputNotes) inputNotes.value = selectedNode.notes;
        
        // 신호등 버튼 활성화 상태 업데이트
        levelBtns.forEach(btn => {
            const level = btn.dataset.level;
            btn.classList.remove('level-active-green', 'level-active-yellow', 'level-active-red');
            if (level === selectedNode.level) {
                btn.classList.add(`level-active-${level}`);
            }
        });
    } else {
        sidePanel.classList.add('translate-x-full');
    }
}

// --- 이벤트 리스너 ---
function setupEventListeners() {
    // 캔버스 마우스/터치 이벤트
    canvasContainer.addEventListener('pointerdown', (e) => {
        const target = e.target;
        
        // 버튼 클릭인 경우 무시 (버튼 이벤트에서 처리)
        if (target.closest('.quick-btn')) return;

        // 노드 클릭
        const nodeEl = target.closest('.node');
        if (nodeEl) {
            const nodeId = nodeEl.dataset.id;
            draggingNodeId = nodeId;
            selectedNodeId = nodeId;
            render();
            return;
        }

        // 캔버스 빈 공간 클릭
        if (target.id === 'canvas-container' || target.closest('.edges') || target.closest('.bg-pattern')) {
            isDraggingCanvas = true;
            dragStart = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            selectedNodeId = null;
            render();
        }
    });

    window.addEventListener('pointermove', (e) => {
        if (isDraggingCanvas) {
            pan = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
            render();
        } else if (draggingNodeId) {
            const newX = e.clientX - pan.x;
            const newY = e.clientY - pan.y;
            updateNode(draggingNodeId, { x: newX, y: newY });
        }
    });

    window.addEventListener('pointerup', () => {
        isDraggingCanvas = false;
        draggingNodeId = null;
    });

    // 캔버스 더블 클릭 (독립된 새 개념 추가)
    canvasContainer.addEventListener('dblclick', (e) => {
        if (e.target.id === 'canvas-container' || e.target.closest('.edges') || e.target.closest('.bg-pattern')) {
            addNode(null, e.clientX - pan.x, e.clientY - pan.y);
        }
    });

    // 동적 생성된 버튼(추가/삭제) 클릭 이벤트 처리 (이벤트 위임)
    nodesContainer.addEventListener('click', (e) => {
        const addBtn = e.target.closest('.quick-btn.add');
        const deleteBtn = e.target.closest('.quick-btn.delete');
        
        if (addBtn) {
            const parentId = addBtn.closest('.node').dataset.id;
            const parentNode = nodes.find(n => n.id === parentId);
            addNode(parentId, parentNode.x + 220, parentNode.y + (Math.random() * 80 - 40));
        }
        
        if (deleteBtn) {
            const nodeId = deleteBtn.closest('.node').dataset.id;
            deleteNode(nodeId);
        }
    });

    // 사이드 패널 이벤트
    btnClosePanel.addEventListener('click', () => {
        selectedNodeId = null;
        render();
    });

    inputTitle.addEventListener('input', (e) => {
        if (selectedNodeId) {
            updateNode(selectedNodeId, { title: e.target.value });
        }
    });

    inputNotes.addEventListener('input', (e) => {
        if (selectedNodeId) {
            updateNode(selectedNodeId, { notes: e.target.value });
        }
    });

    levelBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (selectedNodeId) {
                updateNode(selectedNodeId, { level: btn.dataset.level });
            }
        });
    });

    // AI 개념설명 버튼 이벤트
    btnAiSummary.addEventListener('click', async () => {
        if (!selectedNodeId) return;
        
        const selectedNode = nodes.find(n => n.id === selectedNodeId);
        const conceptName = selectedNode.title || '새 개념';
        
        // 로딩 스피너 표시
        aiLoading.classList.remove('hidden');
        
        try {
            // ⚠️ 변경: 구글 API로 직접 보내지 않고, 우리의 Vercel 안전한 서버 백엔드로 요청합니다.
            const response = await fetch('/api/summary', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ conceptName: conceptName })
            });
            
            if (!response.ok) throw new Error('서버 요청에 실패했습니다.');
            
            const data = await response.json();
            const aiText = data.summary;
            
            const summaryResult = `[✨ AI 개념설명: ${conceptName}]\n${aiText}\n\n--- (이 아래에 학생 메모를 자유롭게 추가하세요) ---\n\n`;
            
            const currentNotes = selectedNode.notes.trim();
            // 기존 메모가 있으면 아래에 추가, 없으면 설명만 삽입
            const newNotes = currentNotes ? currentNotes + '\n\n' + summaryResult : summaryResult;
            
            updateNode(selectedNodeId, { notes: newNotes });
            inputNotes.value = newNotes; // 커서 포커스 상태에서도 업데이트 반영
            
        } catch (error) {
            console.error('AI 개념설명 오류:', error);
            alert('AI 개념설명을 불러오지 못했습니다. 네트워크 상태나 서버를 확인해주세요.');
        } finally {
            // 로딩 스피너 숨김
            aiLoading.classList.add('hidden');
        }
    });

    // 키보드 이벤트 (Delete 노드 삭제)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') {
            const activeTag = document.activeElement.tagName;
            if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
                if (selectedNodeId && selectedNodeId !== 'root') {
                    deleteNode(selectedNodeId);
                }
            }
        }
    });
}

// --- 액션 ---
function addNode(parentId = null, x, y) {
    const newNodeId = `node_${Date.now()}`;
    nodes.push({
        id: newNodeId,
        x: x,
        y: y,
        title: '새 개념',
        level: 'yellow',
        notes: ''
    });

    if (parentId) {
        edges.push({ id: `edge_${parentId}_${newNodeId}`, source: parentId, target: newNodeId });
    }
    
    selectedNodeId = newNodeId;
    render();
}

function deleteNode(id) {
    nodes = nodes.filter(n => n.id !== id);
    edges = edges.filter(e => e.source !== id && e.target !== id);
    if (selectedNodeId === id) selectedNodeId = null;
    render();
}

function updateNode(id, updates) {
    nodes = nodes.map(n => n.id === id ? { ...n, ...updates } : n);
    render();
}

// 유틸리티
function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

// 앱 시작
init();
