import type { Todo, CreateTodoRequest, UpdateTodoRequest } from "./types";

export class TodoStore {
  private todos: Todo[] = [];
  private nextId: number = 1;

  /**
   * すべてのTodoを取得する
   * 防御的プログラミング: 元の配列のディープコピーを返す
   */
  getAll(): Todo[] {
    return this.todos.map(todo => ({ ...todo }));
  }

  /**
   * 新しいTodoを作成する
   * @param request - 作成するTodoの情報
   * @returns 作成されたTodo
   * @throws タイトルが空または空白のみの場合にエラーを投げる
   */
  create(request: CreateTodoRequest): Todo {
    this.validateTitle(request.title);

    const todo: Todo = {
      id: this.nextId++,
      title: request.title.trim(),
      completed: false,
    };

    this.todos.push(todo);
    return { ...todo }; // 防御的プログラミング: コピーを返す
  }

  /**
   * IDでTodoを検索する
   * @param id - 検索するTodoのID
   * @returns 見つかったTodo、または存在しない場合はundefined
   */
  findById(id: number): Todo | undefined {
    const todo = this.todos.find(t => t.id === id);
    return todo ? { ...todo } : undefined; // 防御的プログラミング: コピーを返す
  }

  /**
   * Todoを更新する
   * @param id - 更新するTodoのID
   * @param updates - 更新内容
   * @returns 更新されたTodo、または存在しない場合はundefined
   * @throws タイトルが空または空白のみの場合にエラーを投げる
   */
  update(id: number, updates: UpdateTodoRequest): Todo | undefined {
    const todoIndex = this.todos.findIndex(t => t.id === id);
    if (todoIndex === -1) {
      return undefined;
    }

    // タイトルが提供されている場合はバリデーション
    if (updates.title !== undefined) {
      this.validateTitle(updates.title);
    }

    // 更新処理
    const currentTodo = this.todos[todoIndex];
    const updatedTodo: Todo = {
      ...currentTodo,
      ...updates,
      // タイトルが提供されている場合はトリム
      title: updates.title !== undefined ? updates.title.trim() : currentTodo.title,
    };

    this.todos[todoIndex] = updatedTodo;
    return { ...updatedTodo }; // 防御的プログラミング: コピーを返す
  }

  /**
   * Todoを削除する
   * @param id - 削除するTodoのID
   * @returns 削除に成功した場合はtrue、存在しない場合はfalse
   */
  delete(id: number): boolean {
    const initialLength = this.todos.length;
    this.todos = this.todos.filter(t => t.id !== id);
    return this.todos.length < initialLength;
  }

  /**
   * タイトルのバリデーション
   * @param title - バリデーションするタイトル
   * @throws タイトルが空または空白のみの場合にエラーを投げる
   */
  private validateTitle(title: string): void {
    if (!title || title.trim().length === 0) {
      throw new Error("Title cannot be empty");
    }
  }
}