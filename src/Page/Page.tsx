import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useEffect } from "react";
import { nanoid } from "nanoid";
import { Cover } from "./Cover";
import { Spacer } from "./Spacer";
import { BasicNode } from "../Node/BasicNode";
import { NodeContainer } from "../Node/NodeContainer";
import { ImageNode } from "../Node/ImageNode";
import { Title } from "./Title";
import { TopBar } from "./TopBar";
import { useAppState } from "../state/AppStateContext";
import { usePages } from "../state/PagesContext";

export const Page = () => {
  const { page, title, nodes, addNode, setNodes, setFocusedNodeIndex } =
    useAppState();
  const { setPageTitle } = usePages();

  // keep this page's name in the sidebar list in step with the title as you type
  useEffect(() => {
    setPageTitle(page.id, title);
  }, [page.id, title, setPageTitle]);

  const sensors = useSensors(
    // small distance so a plain click on the handle isn't a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const oldIndex = nodes.findIndex((node) => node.id === active.id);
    const newIndex = nodes.findIndex((node) => node.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    setNodes(arrayMove(nodes, oldIndex, newIndex));
    // keep focus on the node that was moved
    setFocusedNodeIndex(newIndex);
  };

  const addNodeAtEnd = () => {
    const last = nodes[nodes.length - 1];
    // reuse a trailing empty paragraph instead of piling up blank ones
    if (last && last.type === "text" && last.value === "") {
      setFocusedNodeIndex(nodes.length - 1);
      return;
    }
    addNode({ type: "text", id: nanoid(), value: "" }, nodes.length);
    setFocusedNodeIndex(nodes.length);
  };

  return (
    <div className="min-h-screen bg-canvas">
      <TopBar />
      <main className="mx-auto w-full max-w-3xl px-2 pb-24">
        <Cover />
        <Title />
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={nodes.map((node) => node.id)}
            strategy={verticalListSortingStrategy}
          >
            {nodes.map((node, index) => (
              <NodeContainer key={node.id} id={node.id}>
                {node.type === "image" ? (
                  <ImageNode node={node} index={index} />
                ) : (
                  <BasicNode node={node} index={index} />
                )}
              </NodeContainer>
            ))}
          </SortableContext>
        </DndContext>
        <Spacer handleClick={addNodeAtEnd} showHint={nodes.length === 0} />
      </main>
    </div>
  );
};
