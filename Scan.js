let currentRotation = 0;
let currentZoom = 1;
let currentImage = null;
let imageHistory = [];
let historyIndex = -1;
let isDraggingVertical = false;
let isDraggingHorizontal = false;
let verticalLinePosition = 50;
let horizontalLinePosition = 50;

let imageList = [];
let currentImageIndex = 0;
let isPanning = false;
let panStartX = 0;
let panStartY = 0;
let panStartScrollX = 0;
let panStartScrollY = 0;
let zoomOriginX = 0.5;
let zoomOriginY = 0.5;

let isResizingPanel = false;
let resizeStartX = 0;
let panelStartWidth = 0;

let cloneData = null;

let isDraggingClone = false;

let lastMousePosition = { x: 0, y: 0 };

// ===== 노이즈 제거(복사·이동) =====관련 변수 및 함수
let noiseMode = false;
let selecting = false;
let startX, startY;
let floatingCloneEl = document.getElementById("floatingClone");
let selectionBox = document.getElementById("selectionBox");

// ✨ 수정: 고정 픽셀 오프셋 대신 비율 기반 오프셋으로 변경 (항상 중앙을 잡도록 0.5로 설정)
let cloneOffsetRatioX = 0.5;
let cloneOffsetRatioY = 0.5;

// 그리드 라인 생성 함수
function createGridLines() {
  const gridOverlay = document.getElementById("gridOverlay");
  gridOverlay.innerHTML = "";

  // 수직 중앙선 생성
  const verticalLine = document.createElement("div");
  verticalLine.className = "grid-line vertical";
  verticalLine.style.left = verticalLinePosition + "%";
  verticalLine.style.cursor = "col-resize";
  verticalLine.style.width = "3px";
  verticalLine.style.pointerEvents = "auto";
  gridOverlay.appendChild(verticalLine);

  // 수평 중앙선 생성
  const horizontalLine = document.createElement("div");
  horizontalLine.className = "grid-line horizontal";
  horizontalLine.style.top = horizontalLinePosition + "%";
  horizontalLine.style.cursor = "row-resize";
  horizontalLine.style.height = "3px";
  horizontalLine.style.pointerEvents = "auto";
  gridOverlay.appendChild(horizontalLine);

  addGridLineEventListeners();
}

// 그리드 라인 이벤트 리스너 추가
function addGridLineEventListeners() {
  const gridOverlay = document.getElementById("gridOverlay");
  const verticalLine = gridOverlay.querySelector(".vertical");
  const horizontalLine = gridOverlay.querySelector(".horizontal");
  const imageViewer = document.getElementById("imageViewer");

  if (verticalLine) {
    verticalLine.addEventListener("mousedown", function (e) {
      e.preventDefault();
      isDraggingVertical = true;
      imageViewer.style.cursor = "col-resize";

      const handleMouseMove = function (e) {
        if (isDraggingVertical) {
          const rect = gridOverlay.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));

          verticalLinePosition = percentage;
          verticalLine.style.left = percentage + "%";
        }
      };

      const handleMouseUp = function () {
        isDraggingVertical = false;
        imageViewer.style.cursor = "";
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    });
  }

  if (horizontalLine) {
    horizontalLine.addEventListener("mousedown", function (e) {
      e.preventDefault();
      isDraggingHorizontal = true;
      imageViewer.style.cursor = "row-resize";

      const handleMouseMove = function (e) {
        if (isDraggingHorizontal) {
          const rect = gridOverlay.getBoundingClientRect();
          const y = e.clientY - rect.top;
          const percentage = Math.max(
            0,
            Math.min(100, (y / rect.height) * 100)
          );

          horizontalLinePosition = percentage;
          horizontalLine.style.top = percentage + "%";
        }
      };

      const handleMouseUp = function () {
        isDraggingHorizontal = false;
        imageViewer.style.cursor = "";
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    });
  }
}

function resetGridLines() {
  verticalLinePosition = 50;
  horizontalLinePosition = 50;
  createGridLines();
}

function toggleGridLines() {
  const gridOverlay = document.getElementById("gridOverlay");
  const isVisible = gridOverlay.style.display !== "none";
  gridOverlay.style.display = isVisible ? "none" : "block";
}

// zoomImage 함수
function zoomImage(deltaY, clientX, clientY) {
  if (!currentImage) return;
  const scrollContainer = document.querySelector(".image-scroll-container");
  const img = document.getElementById("documentImage");
  if (!img || !scrollContainer) return;

  const containerRect = scrollContainer.getBoundingClientRect();

  // 마우스 좌표가 제공되지 않으면 중앙으로 설정
  if (typeof clientX === "undefined" || typeof clientY === "undefined") {
    clientX = containerRect.left + containerRect.width / 2;
    clientY = containerRect.top + containerRect.height / 2;
  }

  // 컨테이너 기준 마우스 위치
  const mouseX = clientX - containerRect.left;
  const mouseY = clientY - containerRect.top;

  // 현재 스크롤 위치 고려한 실제 마우스 위치
  const scrollAdjustedMouseX = mouseX + scrollContainer.scrollLeft;
  const scrollAdjustedMouseY = mouseY + scrollContainer.scrollTop;

  // 현재 이미지의 실제 렌더링 위치와 크기
  const imgRect = img.getBoundingClientRect();
  const imgLeft =
    imgRect.left - containerRect.left + scrollContainer.scrollLeft;
  const imgTop = imgRect.top - containerRect.top + scrollContainer.scrollTop;
  const currentWidth = img.clientWidth;
  const currentHeight = img.clientHeight;

  // 마우스가 이미지 내부의 어느 위치인지 정확히 계산 (0~1 비율)
  const relativeMouseX = (scrollAdjustedMouseX - imgLeft) / currentWidth;
  const relativeMouseY = (scrollAdjustedMouseY - imgTop) / currentHeight;

  // 마우스가 이미지 영역 밖에 있다면 중앙으로 설정
  if (
    relativeMouseX < 0 ||
    relativeMouseX > 1 ||
    relativeMouseY < 0 ||
    relativeMouseY > 1
  ) {
    zoomOriginX = 0.5;
    zoomOriginY = 0.5;
  } else {
    zoomOriginX = relativeMouseX;
    zoomOriginY = relativeMouseY;
  }

  // 확대/축소 배율 계산
  const zoomFactor = deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(0.1, Math.min(10, currentZoom * zoomFactor));

  if (newZoom === currentZoom) return; // 제한에 걸려 변화가 없으면 리턴

  currentZoom = newZoom;
  updateImageTransform();
}

function zoomIn() {
  const viewer = document.getElementById("imageViewer");
  if (!viewer) return;
  const rect = viewer.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  zoomImage(-100, cx, cy);
  saveState();
}

function zoomOut() {
  const viewer = document.getElementById("imageViewer");
  if (!viewer) return;
  const rect = viewer.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  zoomImage(100, cx, cy);
  saveState();
}

function resetZoom() {
  currentZoom = 1;
  updateImageTransform();
  saveState();
}

function fitToWindow() {
  fitImageToViewer();
}

function rotateImage(degrees) {
  if (currentImage) {
    currentRotation += degrees;

    while (currentRotation >= 360) currentRotation -= 360;
    while (currentRotation < 0) currentRotation += 360;

    updateImageTransform();
    updateRotationDisplay();
    saveState();
  }
}

function resetImage() {
  if (currentImage) {
    currentRotation = 0;
    currentZoom = 1;
    fitImageToViewer();
    updateRotationDisplay();
    resetGridLines();
    saveState();
  }
}

function saveState() {
  if (historyIndex < imageHistory.length - 1) {
    imageHistory = imageHistory.slice(0, historyIndex + 1);
  }
  imageHistory.push({
    image: currentImage,
    rotation: currentRotation,
    zoom: currentZoom,
  });
  historyIndex++;

  if (imageHistory.length > 20) {
    imageHistory.shift();
    historyIndex--;
  }
}

function undo() {
  if (historyIndex > 0) {
    historyIndex--;
    const state = imageHistory[historyIndex];
    currentImage = state.image;
    currentRotation = state.rotation;
    currentZoom = state.zoom;

    updateImageTransform();
    updateRotationDisplay();
  }
}

function redo() {
  if (historyIndex < imageHistory.length - 1) {
    historyIndex++;
    const state = imageHistory[historyIndex];
    currentImage = state.image;
    currentRotation = state.rotation;
    currentZoom = state.zoom;

    updateImageTransform();
    updateRotationDisplay();
  }
}

function goToPreviousImage() {
  if (imageList.length > 0 && currentImageIndex > 0) {
    loadImageFromList(currentImageIndex - 1);
  }
}

function goToNextImage() {
  if (imageList.length > 0 && currentImageIndex < imageList.length - 1) {
    loadImageFromList(currentImageIndex + 1);
  }
}

// 마우스 휠 이벤트 핸들러
const imageViewer = document.getElementById("imageViewer");
if (imageViewer) {
  // 기존 이벤트 리스너 제거
  imageViewer.removeEventListener("wheel", handleWheelEvent);

  function handleWheelEvent(e) {
    e.preventDefault();

    if (!currentImage) return;

    if (e.ctrlKey) {
      // Ctrl + Wheel -> 회전 (기존 기능 유지)
      const rotationStep = e.shiftKey ? 0.1 : 0.5;
      const direction = e.deltaY > 0 ? -1 : 1;
      rotateImage(direction * rotationStep);
      saveState();
    } else {
      // 일반 휠 -> 확대/축소 (마우스 커서 기준으로 정확히)
      zoomImage(e.deltaY, e.clientX, e.clientY);
      saveState();
    }
  }

  // 새로운 이벤트 리스너 등록
  imageViewer.addEventListener("wheel", handleWheelEvent, { passive: false });
}

// 썸네일 패널 토글 함수
function toggleThumbnailPanel() {
  const panel = document.getElementById("thumbnailPanel");
  const button = document.querySelector(".collapse-btn");

  if (panel.classList.contains("collapsed")) {
    panel.classList.remove("collapsed");
    button.textContent = "◀";
  } else {
    panel.classList.add("collapsed");
    button.textContent = "▶";
  }
}

function toggleThumbnailPanel() {
  const panel = document.getElementById("thumbnailPanel");
  panel.classList.toggle("collapsed");

  if (panel.classList.contains("collapsed")) {
    panel.style.width = "";
  }

  // 레이아웃 변화가 반영된 다음에 transform 재계산
  requestAnimationFrame(() => setTimeout(updateImageTransform, 50));
}

function initializePanelResize() {
  const resizeHandle = document.getElementById("resizeHandle");
  const thumbnailPanel = document.getElementById("thumbnailPanel");

  if (!resizeHandle || !thumbnailPanel) return;

  resizeHandle.addEventListener("mousedown", function (e) {
    // 패널이 접혀있으면 리사이즈 금지
    if (thumbnailPanel.classList.contains("collapsed")) return;

    e.preventDefault();
    e.stopPropagation(); // 이벤트 전파 방지 추가

    isResizingPanel = true;
    resizeStartX = e.clientX;
    panelStartWidth = thumbnailPanel.offsetWidth;

    document.body.style.cursor = "w-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = function (e) {
      if (!isResizingPanel) return;

      const deltaX = e.clientX - resizeStartX;
      const newWidth = Math.max(150, Math.min(400, panelStartWidth + deltaX));

      thumbnailPanel.style.width = newWidth + "px";

      updateImageTransform();
    };

    const handleMouseUp = function () {
      isResizingPanel = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";

      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  });
}

function chooseLoadType() {
  const choice = confirm(
    "폴더 전체를 불러오시겠습니까?\n취소하면 개별 이미지를 선택합니다."
  );
  if (choice) {
    document.getElementById("folderInput").click();
  } else {
    document.getElementById("fileInput").click();
  }
}

function handleFileSelect(event) {
  const files = Array.from(event.target.files);
  const imageFiles = files.filter((file) => file.type.startsWith("image/"));

  if (imageFiles.length === 0) {
    alert("선택한 파일 중에 이미지가 없습니다.");
    return;
  }

  imageList = imageFiles.map((file) => ({
    file: file,
    name: file.name,
    path: file.name,
  }));

  currentImageIndex = 0;
  loadImageFromList(0);
  updateThumbnailList();

  event.target.value = "";
}

function handleFolderSelect(event) {
  const files = Array.from(event.target.files);
  const imageFiles = files.filter((file) => file.type.startsWith("image/"));

  if (imageFiles.length === 0) {
    alert("선택한 폴더에 이미지 파일이 없습니다.");
    return;
  }

  imageList = imageFiles.map((file) => ({
    file: file,
    name: file.name,
    path: file.webkitRelativePath || file.name,
  }));

  currentImageIndex = 0;
  loadImageFromList(0);
  updateThumbnailList();

  event.target.value = "";
}

function loadImageFromList(index) {
  if (index < 0 || index >= imageList.length) return;

  const imageData = imageList[index];
  const reader = new FileReader();
  reader.onload = function (e) {
    displayImage(e.target.result, imageData.file);
    updateImageInfo(imageData.file);
    currentImageIndex = index;
    updateThumbnailActiveState();
  };
  reader.readAsDataURL(imageData.file);
}

function createThumbnailItem(imageData, index) {
  const template = document.getElementById("thumbnailTemplate");
  const wrapper = template.content
    .cloneNode(true)
    .querySelector(".thumbnail-wrapper");

  const thumbnailItem = wrapper.querySelector(".thumbnail-item");
  const img = wrapper.querySelector(".thumbnail-image");
  const indexElement = wrapper.querySelector(".thumbnail-index");
  const deleteButton = wrapper.querySelector(".thumbnail-delete");
  const nameElement = wrapper.querySelector(".thumbnail-name");

  indexElement.textContent = index + 1;
  nameElement.textContent = imageData.name;
  nameElement.title = imageData.name;

  const reader = new FileReader();
  reader.onload = function (e) {
    img.src = e.target.result;
    img.alt = imageData.name;
  };
  reader.readAsDataURL(imageData.file);

  thumbnailItem.addEventListener("click", function (e) {
    if (!e.target.classList.contains("thumbnail-delete")) {
      loadImageFromList(index);
    }
  });

  deleteButton.addEventListener("click", function (e) {
    e.stopPropagation();
    deleteImage(index);
  });

  return wrapper;
}

function updateThumbnailList() {
  const thumbnailList = document.getElementById("thumbnailList");
  const noImagesMessage = document.getElementById("noImagesMessage");

  const existingItems = thumbnailList.querySelectorAll(".thumbnail-wrapper");
  existingItems.forEach((item) => item.remove());

  if (imageList.length === 0) {
    noImagesMessage.style.display = "block";
    return;
  }

  noImagesMessage.style.display = "none";

  imageList.forEach((imageData, index) => {
    const thumbnailItem = createThumbnailItem(imageData, index);
    thumbnailList.appendChild(thumbnailItem);
  });
}

function deleteImage(index) {
  if (index < 0 || index >= imageList.length) return;

  if (!confirm(`"${imageList[index].name}" 이미지를 삭제하시겠습니까?`)) {
    return;
  }

  imageList.splice(index, 1);

  if (currentImageIndex >= index) {
    if (currentImageIndex > 0) {
      currentImageIndex--;
    }
  }

  updateThumbnailList();

  if (imageList.length > 0) {
    loadImageFromList(Math.min(currentImageIndex, imageList.length - 1));
  } else {
    const container = document.getElementById("imageContainer");
    container.innerHTML = "";
    currentImage = null;
    currentImageIndex = 0;
    updateImageInfo(null);
  }
}

function updateThumbnailActiveState() {
  const thumbnailItems = document.querySelectorAll(".thumbnail-item");
  thumbnailItems.forEach((item, index) => {
    item.classList.toggle("active", index === currentImageIndex);
  });
}

// 간소화된 이미지 표시 함수 - 정중앙 배치
function displayImage(src, file) {
  const container = document.getElementById("imageContainer");
  container.innerHTML = `
        <div class="image-scroll-container">
            <img src="${src}" class="document-image" id="documentImage">
        </div>
    `;

  currentImage = src;
  currentRotation = 0;
  currentZoom = 1;

  const img = document.getElementById("documentImage");
  img.onload = function () {
    fitImageToViewer();
    setupImagePanning();
  };

  updateImageTransform();
  updateRotationDisplay();
  saveState();
}

// 이미지를 뷰어에 맞게 자동 크기 조정 - 정중앙 배치
function fitImageToViewer() {
  const img = document.getElementById("documentImage");
  const viewer = document.getElementById("imageViewer");
  const scrollContainer = document.querySelector(".image-scroll-container");
  if (!img || !viewer || !scrollContainer) return;

  const viewerRect = viewer.getBoundingClientRect();
  const maxWidth = viewerRect.width * 0.9;
  const maxHeight = viewerRect.height * 0.9;

  const scaleX = maxWidth / img.naturalWidth;
  const scaleY = maxHeight / img.naturalHeight;

  currentZoom = Math.min(scaleX, scaleY, 1);

  zoomOriginX = 0.5;
  zoomOriginY = 0.5;

  updateImageTransform();

  // 초기 스크롤 위치 리셋
  scrollContainer.scrollLeft = 0;
  scrollContainer.scrollTop = 0;
  saveState();
}

// 개선된 이미지 변환 업데이트 함수 (복사본 동적 업데이트 포함)
let prevScaledWidth = 0;
let prevScaledHeight = 0;

function updateImageTransform() {
  const img = document.getElementById("documentImage");
  const scrollContainer = document.querySelector(".image-scroll-container");
  if (!img || !scrollContainer) return;

  img.style.transform = `rotate(${currentRotation}deg)`;
  img.style.transformOrigin = "center center";

  const scaledWidth = Math.round(img.naturalWidth * currentZoom);
  const scaledHeight = Math.round(img.naturalHeight * currentZoom);

  img.style.width = scaledWidth + "px";
  img.style.height = scaledHeight + "px";

  const viewerW = scrollContainer.clientWidth;
  const viewerH = scrollContainer.clientHeight;

  const needScrollX = scaledWidth > viewerW;
  const needScrollY = scaledHeight > viewerH;

  img.style.position = "absolute";
  img.style.margin = "0";

  if (needScrollX || needScrollY) {
    // 스크롤이 필요한 경우
    scrollContainer.style.overflow = "auto";

    // 이미지를 좌상단에 배치하거나 중앙 정렬
    const imgLeft = Math.max(0, (viewerW - scaledWidth) / 2);
    const imgTop = Math.max(0, (viewerH - scaledHeight) / 2);

    img.style.left = imgLeft + "px";
    img.style.top = imgTop + "px";

    // 확대 중심점을 기준으로 스크롤 위치 정확히 계산
    const targetCenterX = zoomOriginX * scaledWidth + imgLeft;
    const targetCenterY = zoomOriginY * scaledHeight + imgTop;

    // 뷰어 중앙에 확대 중심점이 오도록 스크롤 위치 설정
    const targetScrollLeft = targetCenterX - viewerW / 2;
    const targetScrollTop = targetCenterY - viewerH / 2;

    // 스크롤 가능 범위 내로 제한
    const maxScrollLeft = Math.max(0, scaledWidth + imgLeft * 2 - viewerW);
    const maxScrollTop = Math.max(0, scaledHeight + imgTop * 2 - viewerH);

    scrollContainer.scrollLeft = Math.max(
      0,
      Math.min(targetScrollLeft, maxScrollLeft)
    );
    scrollContainer.scrollTop = Math.max(
      0,
      Math.min(targetScrollTop, maxScrollTop)
    );
  } else {
    // 스크롤이 불필요한 경우 - 중앙 정렬
    scrollContainer.style.overflow = "hidden";

    img.style.left = (viewerW - scaledWidth) / 2 + "px";
    img.style.top = (viewerH - scaledHeight) / 2 + "px";

    scrollContainer.scrollLeft = 0;
    scrollContainer.scrollTop = 0;

    zoomOriginX = 0.5;
    zoomOriginY = 0.5;
  }

  // 이전 크기 저장
  prevScaledWidth = scaledWidth;
  prevScaledHeight = scaledHeight;

  // 복사본 업데이트
  if (
    floatingCloneEl &&
    floatingCloneEl.style.display !== "none" &&
    cloneData
  ) {
    updateFloatingCloneDisplay();
    if (isDraggingClone) {
      repositionCloneAfterZoom();
    }
  }
}

// 개선된 패닝 설정
function setupImagePanning() {
  const scrollContainer = document.querySelector(".image-scroll-container");

  if (!scrollContainer) return;

  scrollContainer.removeEventListener("mousedown", handlePanStart);
  scrollContainer.addEventListener("mousedown", handlePanStart);
}

function handlePanStart(e) {
  if (noiseMode) return;
  if (isDraggingVertical || isDraggingHorizontal) return;
  if (e.button !== 0) return;

  e.preventDefault();

  const scrollContainer = document.querySelector(".image-scroll-container");

  if (
    scrollContainer.scrollWidth > scrollContainer.clientWidth ||
    scrollContainer.scrollHeight > scrollContainer.clientHeight
  ) {
    isPanning = true;
    panStartX = e.clientX;
    panStartY = e.clientY;
    panStartScrollX = scrollContainer.scrollLeft;
    panStartScrollY = scrollContainer.scrollTop;

    scrollContainer.style.cursor = "grabbing";

    document.addEventListener("mousemove", handlePanMove);
    document.addEventListener("mouseup", handlePanEnd);
  }
}

function handlePanMove(e) {
  if (!isPanning) return;

  e.preventDefault();

  const deltaX = e.clientX - panStartX;
  const deltaY = e.clientY - panStartY;

  const scrollContainer = document.querySelector(".image-scroll-container");
  scrollContainer.scrollLeft = panStartScrollX - deltaX;
  scrollContainer.scrollTop = panStartScrollY - deltaY;
}

function handlePanEnd(e) {
  if (!isPanning) return;

  isPanning = false;

  const scrollContainer = document.querySelector(".image-scroll-container");
  scrollContainer.style.cursor = "";

  document.removeEventListener("mousemove", handlePanMove);
  document.removeEventListener("mouseup", handlePanEnd);
}

function updateImageInfo(file) {
  if (!file) {
    document.getElementById("resolution") &&
      (document.getElementById("resolution").textContent = "");
    document.getElementById("fileType") &&
      (document.getElementById("fileType").textContent = "");
    return;
  }

  const img = new Image();
  img.onload = function () {
    document.getElementById("resolution") &&
      (document.getElementById(
        "resolution"
      ).textContent = `${this.width} × ${this.height}`);
  };
  img.src = URL.createObjectURL(file);

  document.getElementById("fileType") &&
    (document.getElementById("fileType").textContent = file.type
      .split("/")[1]
      .toUpperCase());
  updateRotationDisplay();
}

function updateRotationDisplay() {
  const angleElement = document.getElementById("angle-value");
  if (angleElement) {
    angleElement.textContent = `${currentRotation.toFixed(1)}°`;
  }
}

function enableNoiseRemoval() {
  floatingCloneEl.style.display = "none";
  selectionBox.style.display = "none";
  cloneData = null;
  selecting = false;

  selectionBox.style.border = "2px dashed #00bcd4";
  floatingCloneEl.style.border = "dashed 2px blue";

  noiseMode = true;
  const viewer = document.getElementById("imageViewer");
  viewer.style.cursor = "crosshair";

  // 기존 이벤트 리스너 제거 후 새로 등록
  viewer.removeEventListener("mousedown", startSelection);
  viewer.addEventListener("mousedown", startSelection);
}

function startSelection(e) {
  if (!noiseMode || e.button !== 0) return;

  const img = document.getElementById("documentImage");
  if (!img) return;

  e.preventDefault();
  selecting = true;

  const rect = img.getBoundingClientRect(); // 이미지 기준

  // 이미지 바깥을 클릭해도 드래그가 시작되도록 기존의 경계 확인 로직을 제거했습니다.
  // 시작 좌표는 이미지 바깥(음수 값 등)이 될 수 있습니다.
  startX = e.clientX - rect.left;
  startY = e.clientY - rect.top;

  // 선택 상자의 초기 위치 설정 (화면에 표시될 때를 위함)
  selectionBox.style.left = e.clientX + "px";
  selectionBox.style.top = e.clientY + "px";
  selectionBox.style.width = "0px";
  selectionBox.style.height = "0px";
  selectionBox.style.display = "block";

  document.addEventListener("mousemove", drawSelection);
  document.addEventListener("mouseup", endSelection);
}

function drawSelection(e) {
  if (!selecting) return;

  const img = document.getElementById("documentImage");
  if (!img) return;
  const rect = img.getBoundingClientRect();

  // 현재 마우스 위치를 이미지 기준으로 계산합니다.
  const currentX = e.clientX - rect.left;
  const currentY = e.clientY - rect.top;

  // 사용자가 드래그한 전체 영역을 정의합니다 (이미지 바깥 포함 가능).
  const dragX1 = Math.min(startX, currentX);
  const dragY1 = Math.min(startY, currentY);
  const dragX2 = Math.max(startX, currentX);
  const dragY2 = Math.max(startY, currentY);

  // 이미지 자체의 경계를 정의합니다.
  const imgX1 = 0;
  const imgY1 = 0;
  const imgX2 = img.clientWidth;
  const imgY2 = img.clientHeight;

  // 드래그 영역과 이미지 경계가 겹치는 영역(교집합)을 계산합니다.
  const finalX = Math.max(dragX1, imgX1);
  const finalY = Math.max(dragY1, imgY1);
  const finalX2 = Math.min(dragX2, imgX2);
  const finalY2 = Math.min(dragY2, imgY2);

  // 교집합의 너비와 높이를 계산합니다 (음수가 되지 않도록 보정).
  const finalW = Math.max(0, finalX2 - finalX);
  const finalH = Math.max(0, finalY2 - finalY);

  // 최종 계산된 '순수 이미지 영역'에만 선택 박스를 표시합니다.
  selectionBox.style.left = rect.left + finalX + "px";
  selectionBox.style.top = rect.top + finalY + "px";
  selectionBox.style.width = finalW + "px";
  selectionBox.style.height = finalH + "px";
}

function endSelection(e) {
  selecting = false;
  document.removeEventListener("mousemove", drawSelection);
  document.removeEventListener("mouseup", endSelection);

  const img = document.getElementById("documentImage");
  if (!img) return;

  const imgRect = img.getBoundingClientRect();
  const scaleX = img.naturalWidth / img.width;
  const scaleY = img.naturalHeight / img.height;

  const selRect = selectionBox.getBoundingClientRect();

  // --- 원본 이미지 좌표계 기준 선택 영역 저장 ---
  const sx = (selRect.left - imgRect.left) * scaleX;
  const sy = (selRect.top - imgRect.top) * scaleY;
  const sw = selRect.width * scaleX;
  const sh = selRect.height * scaleY;

  // 복사본 원본 좌표 데이터 저장
  cloneData = { sx, sy, sw, sh };

  // 선택 영역 캔버스로 잘라오기
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = sw;
  tempCanvas.height = sh;
  const ctx = tempCanvas.getContext("2d");

  const image = new Image();
  image.onload = function () {
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);

    floatingCloneEl.src = tempCanvas.toDataURL();
    floatingCloneEl.style.display = "block";
    floatingCloneEl.style.opacity = "0.7";

    // ✨ 수정: 고정 픽셀 오프셋을 계산하는 부분을 제거했습니다.
    // (이제 비율 오프셋을 전역으로 사용합니다.)

    // 현재 확대 배율을 반영해서 표시
    updateFloatingCloneDisplay();

    // 이동 가능하도록 리스너 등록
    document.addEventListener("mousemove", dragClone);
    document.addEventListener("mouseup", dropClone);
    isDraggingClone = true;
    document.querySelectorAll("#gridOverlay .grid-line").forEach((line) => {
      line.style.pointerEvents = "none";
    });
  };
  image.src = img.src;

  // 선택 박스 숨김
  selectionBox.style.display = "none";
  selectionBox.style.border = "none";
}

function updateFloatingCloneDisplay(updatePosition = true) {
  if (!cloneData) return;
  const img = document.getElementById("documentImage");
  if (!img) return;

  const imgRect = img.getBoundingClientRect();
  const scaleX = img.clientWidth / img.naturalWidth;
  const scaleY = img.clientHeight / img.naturalHeight;

  // 크기 업데이트: 항상 현재 배율에 맞게 크기를 조절합니다.
  const scaledW = cloneData.sw * scaleX;
  const scaledH = cloneData.sh * scaleY;
  floatingCloneEl.style.width = `${scaledW}px`;
  floatingCloneEl.style.height = `${scaledH}px`;

  // 위치 업데이트: updatePosition 파라미터가 true일 때만 위치를 조절합니다.
  if (updatePosition) {
    const scaledX = imgRect.left + cloneData.sx * scaleX;
    const scaledY = imgRect.top + cloneData.sy * scaleY;
    floatingCloneEl.style.left = `${scaledX}px`;
    floatingCloneEl.style.top = `${scaledY}px`;
  }
}

function dragClone(e) {
  lastMousePosition.x = e.clientX;
  lastMousePosition.y = e.clientY;

  const img = document.getElementById("documentImage");
  const viewport = document.querySelector(".image-scroll-container");
  if (!img || !viewport) return;

  const imgRect = img.getBoundingClientRect();
  const viewportRect = viewport.getBoundingClientRect();

  // ✨ 수정: 현재 복사본 크기에 비율을 곱해 실시간으로 픽셀 오프셋을 계산
  const currentOffsetX = floatingCloneEl.offsetWidth * cloneOffsetRatioX;
  const currentOffsetY = floatingCloneEl.offsetHeight * cloneOffsetRatioY;

  let newLeft = e.clientX - currentOffsetX;
  let newTop = e.clientY - currentOffsetY;

  const minLeft = Math.max(imgRect.left, viewportRect.left);
  const maxLeft =
    Math.min(imgRect.right, viewportRect.right) - floatingCloneEl.offsetWidth;
  const minTop = Math.max(imgRect.top, viewportRect.top);
  const maxTop =
    Math.min(imgRect.bottom, viewportRect.bottom) - floatingCloneEl.offsetHeight;

  newLeft = Math.max(minLeft, Math.min(newLeft, maxLeft));
  newTop = Math.max(minTop, Math.min(newTop, maxTop));

  floatingCloneEl.style.left = newLeft + "px";
  floatingCloneEl.style.top = newTop + "px";
}

function repositionCloneAfterZoom() {
  if (!isDraggingClone || !floatingCloneEl) return;

  const { x, y } = lastMousePosition;

  const img = document.getElementById("documentImage");
  const viewport = document.querySelector(".image-scroll-container");
  if (!img || !viewport) return;

  const imgRect = img.getBoundingClientRect();
  const viewportRect = viewport.getBoundingClientRect();

  // ✨ 수정: dragClone과 동일하게, 비율 기반으로 픽셀 오프셋을 다시 계산
  const currentOffsetX = floatingCloneEl.offsetWidth * cloneOffsetRatioX;
  const currentOffsetY = floatingCloneEl.offsetHeight * cloneOffsetRatioY;

  let newLeft = x - currentOffsetX;
  let newTop = y - currentOffsetY;

  const minLeft = Math.max(imgRect.left, viewportRect.left);
  const maxLeft =
    Math.min(imgRect.right, viewportRect.right) - floatingCloneEl.offsetWidth;
  const minTop = Math.max(imgRect.top, viewportRect.top);
  const maxTop =
    Math.min(imgRect.bottom, viewportRect.bottom) - floatingCloneEl.offsetHeight;

  newLeft = Math.max(minLeft, Math.min(newLeft, maxLeft));
  newTop = Math.max(minTop, Math.min(newTop, maxTop));

  floatingCloneEl.style.left = newLeft + "px";
  floatingCloneEl.style.top = newTop + "px";
}

function dropClone(e) {
  isDraggingClone = false;
  document.removeEventListener("mousemove", dragClone);
  document.removeEventListener("mouseup", dropClone);

  const img = document.getElementById("documentImage");
  const imgRect = img.getBoundingClientRect();
  const scaleX = img.naturalWidth / img.width;
  const scaleY = img.naturalHeight / img.height;

  // ✨ 수정: 최종 드롭 위치도 비율 기반 오프셋으로 정확하게 계산
  const currentOffsetX = floatingCloneEl.offsetWidth * cloneOffsetRatioX;
  const currentOffsetY = floatingCloneEl.offsetHeight * cloneOffsetRatioY;

  const dropX = (e.clientX - imgRect.left - currentOffsetX) * scaleX;
  const dropY = (e.clientY - imgRect.top - currentOffsetY) * scaleY;

  const cloneImage = new Image();
  cloneImage.onload = function () {
    const mainCanvas = document.createElement("canvas");
    mainCanvas.width = img.naturalWidth;
    mainCanvas.height = img.naturalHeight;
    const ctx = mainCanvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.drawImage(cloneImage, dropX, dropY);

    const prevZoom = currentZoom;
    const prevRotation = currentRotation;
    const prevScrollLeft = document.querySelector(
      ".image-scroll-container"
    ).scrollLeft;
    const prevScrollTop = document.querySelector(
      ".image-scroll-container"
    ).scrollTop;

    img.src = mainCanvas.toDataURL();
    img.onload = function () {
      currentZoom = prevZoom;
      currentRotation = prevRotation;
      updateImageTransform();
      document.querySelector(".image-scroll-container").scrollLeft =
        prevScrollLeft;
      document.querySelector(".image-scroll-container").scrollTop =
        prevScrollTop;
    };

    floatingCloneEl.style.opacity = "1";
    floatingCloneEl.style.display = "none";
    floatingCloneEl.style.border = "none";
    floatingCloneEl.src = "";
    floatingCloneEl.removeAttribute("src");
    floatingCloneEl.style.left = floatingCloneEl.style.top = "0px";
    floatingCloneEl.style.width = floatingCloneEl.style.height = "0px";
    cloneData = null;
    noiseMode = false;
    document.getElementById("imageViewer").style.cursor = "default";

    document.getElementById("gridOverlay").style.pointerEvents = "";
  };
  cloneImage.src = floatingCloneEl.src;
}

// 키보드 단축키
document.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.metaKey) {
    if (e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
      e.preventDefault();
      redo();
    } else if (e.key === "0") {
      e.preventDefault();
      fitToWindow();
    }
  } else if (!e.ctrlKey && !e.metaKey) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToPreviousImage();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goToNextImage();
    }
  }
});

// 윈도우 크기 변경 시 그리드 라인 재생성
window.addEventListener("resize", function () {
  createGridLines();
  if (currentImage) {
    setTimeout(() => {
      fitImageToViewer();
    }, 100);
  }
});

// 페이지 로드 시 초기화
window.addEventListener("load", function () {
  createGridLines();
  initializePanelResize();

  const securityType = document.getElementById("securityType");
  if (securityType) {
    handleSecurityTypeChange();
  }
});